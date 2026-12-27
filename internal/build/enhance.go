package build

import (
	"fmt"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/p5lukas/p5converter/internal/ffmpeg"
)

// Enhance bundles everything that improves the picture or the compression before / while encoding (all off by default).
// The simple mode of the UI only sets Fine, Crop, Deint, Denoise, Deband and Tonemap; the professional mode adds X265.
type Enhance struct {
	// Fine: x265 fine tuning bundle (CPU + HEVC only): "" = off, "film" = real film, "anime" = animation.
	Fine string `json:"fine"`
	// Crop: cut black bars. CropRect ("w:h:x:y") is found by the job runner per file, a client never sets it.
	Crop bool `json:"crop"`
	// Deint: "" = off, "auto" = look at the file and deinterlace / inverse telecine only when needed. DeintMode ("bwdif" | "ivtc")
	// is the result of that look and is set by the job runner.
	Deint string `json:"deint"`
	// Denoise: "" = off | light | medium | strong.
	Denoise string `json:"denoise"`
	// Deband: smooth colour gradients (removes the stripes in skies and dark scenes).
	Deband bool `json:"deband"`
	// Tonemap: convert HDR to SDR (BT.709). Ignored (with a note) for sources that are not HDR.
	Tonemap bool `json:"tonemap"`
	// X265: the professional mode, single values on top of the Fine bundle (zero value = bundle default).
	X265 X265Opts `json:"x265"`
	// QsvTune: the Quick Sync quality pack (more B frames and references, adaptive frame types, look-ahead – only what the
	// driver confirmed). Counterpart of Fine for the Intel encoder.
	QsvTune bool `json:"qsvTune"`

	CropRect  string `json:"-"`
	DeintMode string `json:"-"`
}

// X265Opts are single x265 values of the professional mode. Zero / empty = the value of the bundle (or x265's own default).
type X265Opts struct {
	PsyRd      float64 `json:"psyRd"`
	PsyRdoq    float64 `json:"psyRdoq"`
	AqStrength float64 `json:"aqStrength"`
	Deblock    string  `json:"deblock"` // "a,b", each -6..6
	Extra      string  `json:"extra"`   // free list "key=value:key=value" (checked against a list of harmless keys)
}

func (x X265Opts) empty() bool {
	return x.PsyRd == 0 && x.PsyRdoq == 0 && x.AqStrength == 0 && strings.TrimSpace(x.Deblock) == "" && strings.TrimSpace(x.Extra) == ""
}

// Wants is true when any picture filter is switched on (before the job runner has looked at the file).
func (e Enhance) Wants() bool {
	return e.Crop || e.Deint != "" || e.Denoise != "" || e.Deband || e.Tonemap
}

// Validate checks the names a client sent and tries the x265 values once; the per-file parts are cleared (only the runner sets them).
func (e *Enhance) Validate() error {
	e.CropRect, e.DeintMode = "", ""
	in := func(v string, ok ...string) bool {
		for _, o := range ok {
			if v == o {
				return true
			}
		}
		return false
	}
	switch {
	case !in(e.Fine, "", "film", "anime"):
		return fmt.Errorf("unbekanntes Feintuning %q", e.Fine)
	case !in(e.Deint, "", "auto"):
		return fmt.Errorf("unbekannte Zeilensprung-Einstellung %q", e.Deint)
	case !in(e.Denoise, "", "light", "medium", "strong"):
		return fmt.Errorf("unbekannte Entrauschen-Stufe %q", e.Denoise)
	}
	_, err := x265Args(*e, 0, &Plan{})
	return err
}

// Filters is true when the options need software filters (a GPU-only decode chain cannot run them).
func (e Enhance) Filters() bool {
	return (e.Crop && e.CropRect != "") || e.DeintMode != "" || e.Denoise != "" || e.Deband || e.Tonemap
}

// Need lists the ffmpeg filters the chosen options need (to compare with what the build has).
func (e Enhance) Need() []string {
	var n []string
	if e.Crop {
		n = append(n, "crop", "cropdetect")
	}
	switch e.Deint {
	case "auto":
		n = append(n, "idet", "bwdif", "fieldmatch", "yadif", "decimate")
	}
	switch e.Denoise {
	case "light", "medium":
		n = append(n, "hqdn3d")
	case "strong":
		n = append(n, "nlmeans")
	}
	if e.Deband {
		n = append(n, "deband")
	}
	if e.Tonemap {
		n = append(n, "zscale", "tonemap")
	}
	return n
}

// Missing returns the needed filters the ffmpeg build does not have (sorted, without repeats).
func (e Enhance) Missing(have map[string]bool) []string {
	seen := map[string]bool{}
	var out []string
	for _, f := range e.Need() {
		if !have[f] && !seen[f] {
			seen[f] = true
			out = append(out, f)
		}
	}
	sort.Strings(out)
	return out
}

// isHDR reports whether the colour tags of the video say "HDR" (PQ or HLG).
func isHDR(vs *ffmpeg.Stream) bool {
	return vs.ColorTransfer == "smpte2084" || vs.ColorTransfer == "arib-std-b67"
}

// IsHDR is the exported form for the server and the UI info.
func IsHDR(vs *ffmpeg.Stream) bool { return vs != nil && isHDR(vs) }

// softwareFilters runs enhanceFilters with a scratch plan, so the caller can decide whether to keep the result.
func softwareFilters(e Enhance, vs *ffmpeg.Stream, ten bool) (pre, post []string, tp *Plan) {
	tp = &Plan{}
	pre, post = enhanceFilters(e, vs, ten, tp)
	return pre, post, tp
}

// enhanceFilters returns the software filters in the order that works best (deinterlace, crop, tone mapping, denoise) and the
// ones that belong behind the resize (deband). It also collects notes for the plan.
func enhanceFilters(e Enhance, vs *ffmpeg.Stream, ten bool, plan *Plan) (pre, post []string) {
	switch e.DeintMode {
	case "bwdif":
		pre = append(pre, "bwdif=mode=send_frame:parity=auto:deint=all")
	case "ivtc":
		pre = append(pre, "fieldmatch=order=auto:combmatch=full", "yadif=mode=send_frame:parity=auto:deint=interlaced", "decimate")
	}
	if e.Crop && e.CropRect != "" {
		pre = append(pre, "crop="+e.CropRect)
	}
	if e.Tonemap {
		if isHDR(vs) {
			pre = append(pre, tonemapChain(vs)...)
			if ten {
				pre = append(pre, "format=yuv420p10le")
			} else {
				pre = append(pre, "format=yuv420p")
			}
			plan.Tonemapped = true
		} else {
			plan.Warnings = append(plan.Warnings, "HDR→SDR ist an, die Quelle ist aber kein HDR – ausgelassen")
		}
	}
	switch e.Denoise {
	case "light":
		pre = append(pre, "hqdn3d=luma_spatial=1.5:chroma_spatial=1.2:luma_tmp=3:chroma_tmp=2.5")
	case "medium":
		pre = append(pre, "hqdn3d=luma_spatial=3:chroma_spatial=2.5:luma_tmp=6:chroma_tmp=4.5")
	case "strong":
		pre = append(pre, "nlmeans=s=2.2:p=5:r=9:pc=5:rc=7")
	}
	if e.Deband {
		if ten {
			post = append(post, "format=yuv420p10le")
		}
		post = append(post, "deband=1thr=0.02:2thr=0.02:3thr=0.02:range=16:blur=1")
	}
	return pre, post
}

// tonemapChain turns PQ / HLG material into BT.709 SDR (linear light, Hable curve, back to BT.709); the input tags are set
// explicitly so files with missing tags still work.
func tonemapChain(vs *ffmpeg.Stream) []string {
	tin := vs.ColorTransfer
	pin, min := vs.ColorPrimaries, vs.ColorSpace
	if pin == "" || pin == "unknown" {
		pin = "bt2020"
	}
	if min == "" || min == "unknown" {
		min = "bt2020nc"
	}
	rin := "tv"
	if vs.ColorRange == "pc" {
		rin = "pc"
	}
	return []string{
		fmt.Sprintf("zscale=tin=%s:min=%s:pin=%s:rin=%s:t=linear:npl=100", tin, min, pin, rin),
		"format=gbrpf32le",
		"zscale=p=bt709",
		"tonemap=tonemap=hable:desat=0",
		"zscale=t=bt709:m=bt709:r=tv",
	}
}

// x265 parameter bundles from the encoding notes (10 bit, slow): ordered as x265 reads them.
var fineBundles = map[string]struct {
	tune   string
	params []string
}{
	"film": {params: []string{
		"sao=0", "deblock=-1,-1", "aq-mode=3", "aq-strength=1", "qg-size=16", "psy-rd=1.5", "psy-rdoq=1.05",
		"weightb=1", "ref=4", "bframes=5", "ipratio=1.3", "pbratio=1.2", "rc-lookahead=80", "lookahead-slices=0",
		"cbqpoffs=-1", "crqpoffs=-1", "fades=1", "strong-intra-smoothing=0", "repeat-headers=1",
	}},
	"anime": {tune: "animation", params: []string{
		"sao=0", "deblock=0,0", "aq-mode=3", "aq-strength=0.85", "qg-size=16", "psy-rd=0.7", "psy-rdoq=0.9",
		"weightb=1", "ref=5", "bframes=8", "ipratio=1.35", "pbratio=1.15", "rc-lookahead=80", "lookahead-slices=0",
		"cbqpoffs=-2", "crqpoffs=-2", "fades=1", "repeat-headers=1",
	}},
}

// FineNames lists the bundles (for the UI check and tests).
func FineNames() []string { return []string{"film", "anime"} }

var x265Key = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
var x265Val = regexp.MustCompile(`^-?[a-z0-9.]+(,-?[a-z0-9.]+)?$`)

// x265Allowed are the keys of the free list: tuning values only, nothing that writes or reads files, sets paths or changes the
// thread layout.
var x265Allowed = map[string]bool{
	"aq-mode": true, "aq-strength": true, "qg-size": true, "psy-rd": true, "psy-rdoq": true, "rdoq-level": true, "deblock": true,
	"sao": true, "selective-sao": true, "limit-sao": true, "ref": true, "bframes": true, "b-adapt": true, "weightb": true,
	"weightp": true, "rc-lookahead": true, "lookahead-slices": true, "ipratio": true, "pbratio": true, "cbqpoffs": true,
	"crqpoffs": true, "fades": true, "repeat-headers": true, "strong-intra-smoothing": true, "tskip": true, "tskip-fast": true,
	"rect": true, "amp": true, "limit-refs": true, "limit-modes": true, "rd": true, "rskip": true, "me": true, "subme": true,
	"merange": true, "early-skip": true, "fast-intra": true, "b-intra": true, "cutree": true, "rc-grain": true, "nr-intra": true,
	"nr-inter": true, "qcomp": true, "max-merge": true, "min-cu-size": true, "max-tu-size": true, "tu-intra-depth": true,
	"tu-inter-depth": true, "constrained-intra": true, "open-gop": true, "keyint": true, "min-keyint": true, "scenecut": true,
	"bframe-bias": true, "hist-scenecut": true, "temporal-mvp": true, "sign-hide": true,
}

// ParseX265Extra turns "key=value:key=value" (also separated by spaces, commas-free) into checked "key=value" items.
// "no-key" becomes key=0, a bare key becomes key=1. Unknown or unsafe keys are an error naming the key.
func ParseX265Extra(s string) ([]string, error) {
	f := strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return r == ':' || r == ' ' || r == '\n' || r == '\t' || r == ';' })
	var out []string
	for _, tok := range f {
		tok = strings.TrimPrefix(tok, "--")
		k, v, has := strings.Cut(tok, "=")
		if !x265Key.MatchString(k) {
			return nil, fmt.Errorf("x265: „%s“ ist kein gültiger Name", tok)
		}
		if strings.HasPrefix(k, "no-") { // no-sao / no-sao=1 → sao=0
			k = strings.TrimPrefix(k, "no-")
			switch {
			case !has || v == "1":
				v = "0"
			case v == "0":
				v = "1"
			default:
				return nil, fmt.Errorf("x265: „no-%s“ nimmt nur 0 oder 1", k)
			}
		} else if !has {
			v = "1"
		}
		if !x265Allowed[k] {
			return nil, fmt.Errorf("x265: „%s“ ist hier nicht erlaubt", k)
		}
		if !x265Val.MatchString(v) {
			return nil, fmt.Errorf("x265: „%s“ hat einen ungültigen Wert", k)
		}
		out = append(out, k+"="+v)
	}
	return out, nil
}

func clampF(v, lo, hi float64) float64 { return math.Min(hi, math.Max(lo, v)) }

func ftoa(v float64) string { return strconv.FormatFloat(math.Round(v*100)/100, 'f', -1, 64) }

// x265Args builds "-tune" and "-x265-params" for the Fine bundle plus the professional values; nil when nothing is set.
// preset 0 = slow … 3 = veryfast: the bundle is made for "slow", psy-rd is capped below that (psy-rdoq only works from slow on).
func x265Args(e Enhance, preset int, plan *Plan) ([]string, error) {
	var params []string
	var tune string
	b, ok := fineBundles[e.Fine]
	if e.Fine != "" && !ok {
		return nil, fmt.Errorf("unbekanntes Feintuning %q", e.Fine)
	}
	if ok {
		tune = b.tune
		params = append(params, b.params...)
		if preset > 0 {
			plan.Warnings = append(plan.Warnings, "Das Feintuning ist für „Langsam“ gedacht – bei schnelleren Stufen wirkt es nur teilweise")
			for i, p := range params {
				if strings.HasPrefix(p, "psy-rd=") {
					v, _ := strconv.ParseFloat(strings.TrimPrefix(p, "psy-rd="), 64)
					params[i] = "psy-rd=" + ftoa(math.Min(v, 1))
				}
			}
		}
	}
	set := func(k, v string) {
		for i, p := range params {
			if strings.HasPrefix(p, k+"=") {
				params[i] = k + "=" + v
				return
			}
		}
		params = append(params, k+"="+v)
	}
	x := e.X265
	if x.PsyRd > 0 {
		set("psy-rd", ftoa(clampF(x.PsyRd, 0, 5)))
	}
	if x.PsyRdoq > 0 {
		set("psy-rdoq", ftoa(clampF(x.PsyRdoq, 0, 10)))
	}
	if x.AqStrength > 0 {
		set("aq-strength", ftoa(clampF(x.AqStrength, 0, 3)))
	}
	if d := strings.TrimSpace(x.Deblock); d != "" {
		a, bb, ok := strings.Cut(d, ",")
		ai, e1 := strconv.Atoi(strings.TrimSpace(a))
		bi, e2 := strconv.Atoi(strings.TrimSpace(bb))
		if !ok || e1 != nil || e2 != nil || ai < -6 || ai > 6 || bi < -6 || bi > 6 {
			return nil, fmt.Errorf("x265: Deblocking muss „a,b“ mit Werten von −6 bis 6 sein")
		}
		set("deblock", fmt.Sprintf("%d,%d", ai, bi))
	}
	if strings.TrimSpace(x.Extra) != "" {
		extra, err := ParseX265Extra(x.Extra)
		if err != nil {
			return nil, err
		}
		for _, kv := range extra {
			k, v, _ := strings.Cut(kv, "=")
			set(k, v)
		}
	}
	var out []string
	if tune != "" {
		out = append(out, "-tune", tune)
	}
	if len(params) > 0 {
		out = append(out, "-x265-params", strings.Join(params, ":"))
	}
	return out, nil
}

// cropSize reads width and height out of "w:h:x:y".
func cropSize(r string) (w, h int, ok bool) {
	p := strings.Split(r, ":")
	if len(p) != 4 {
		return 0, 0, false
	}
	w, e1 := strconv.Atoi(p[0])
	h, e2 := strconv.Atoi(p[1])
	return w, h, e1 == nil && e2 == nil && w > 0 && h > 0
}

var cropRe = regexp.MustCompile(`^\d{1,5}:\d{1,5}:\d{1,5}:\d{1,5}$`)

// ValidCrop checks a crop rectangle "w:h:x:y".
func ValidCrop(r string) bool { return cropRe.MatchString(r) }

// PreviewFilters is the picture part of the filter chain for a single test frame (no resize, no encoder format), in the same order
// the conversion uses. The notes name options that do not apply (e.g. HDR → SDR for an SDR file).
func PreviewFilters(e Enhance, vs *ffmpeg.Stream) (chain []string, notes []string) {
	p := &Plan{}
	pre, post := enhanceFilters(e, vs, true, p)
	return append(pre, post...), p.Warnings
}

// FineBundle returns the x265 values of a bundle ("film" | "anime") for the UI (placeholders in the professional mode) as
// "key=value" items, plus the -tune name; nil for an unknown bundle.
func FineBundle(name string) (params []string, tune string) {
	b, ok := fineBundles[name]
	if !ok {
		return nil, ""
	}
	return append([]string{}, b.params...), b.tune
}
