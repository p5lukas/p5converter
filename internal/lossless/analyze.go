// Package lossless checks whether a "lossless" audio file really is lossless: container and codec, damage (FLAC MD5),
// fake bit depth and the spectrum (MP3/AAC low-pass, upsampled sample rate). The spectrum part is a heuristic, never proof.
package lossless

import (
	"bufio"
	"context"
	"crypto/md5"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"math/bits"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/p5lukas/p5converter/internal/proc"
)

// Levels, mild to severe.
const (
	OK      = "ok"
	Hint    = "hint"    // auffällig
	Suspect = "suspect" // vermutlich nicht verlustfrei
	Fake    = "fake"    // sicher nicht verlustfrei / kein echtes FLAC
	Broken  = "broken"  // beschädigt
)

var rank = map[string]int{OK: 0, Hint: 1, Suspect: 2, Fake: 3, Broken: 4}

const (
	fftN      = 4096
	specRows  = 256
	maxFrames = 300
	avgPoints = 512
	dbLo      = -120.0 // spectrogram colour range
	dbHi      = -20.0
	quietDb   = -60.0 // frames quieter than this do not count for the average
)

// Finding is one statement about the file.
type Finding struct {
	Level string `json:"level"`
	Title string `json:"title"`
	Text  string `json:"text"`
}

// Result is the light part (list view).
type Result struct {
	Level      string    `json:"level"`
	Summary    string    `json:"summary"`
	Findings   []Finding `json:"findings"`
	Codec      string    `json:"codec"`
	Format     string    `json:"format"`
	SampleRate int       `json:"sampleRate"`
	Channels   int       `json:"channels"`
	BitDepth   int       `json:"bitDepth"`
	EffBits    int       `json:"effBits"` // really used bits (0 = unknown)
	Duration   float64   `json:"duration"`
	MD5        string    `json:"md5"` // ok | bad | none (not stored) | skip (not a FLAC / not checkable)
	Samples    int64     `json:"samples"`
	Expected   int64     `json:"expected"`
	Cut        Cut       `json:"cut"`
	UpFrom     int       `json:"upFrom"` // sample rate of the presumed source when upsampled (0 = unclear)
	Upsampled  bool      `json:"upsampled"`
	Guess      string    `json:"guess,omitempty"`
	Silent     bool      `json:"silent"`
}

// Spectrum is the heavy part (detail view).
type Spectrum struct {
	Rows    int       `json:"rows"`
	Cols    int       `json:"cols"`
	Nyquist float64   `json:"nyquist"`
	Secs    float64   `json:"secs"`
	DbLo    float64   `json:"dbLo"`
	DbHi    float64   `json:"dbHi"`
	Data    []byte    `json:"data"`   // Cols × Rows, column after column, row 0 = lowest frequency, 0..255 = DbLo..DbHi
	Quiet   []bool    `json:"quiet"`  // column too quiet for the average
	Avg     []float64 `json:"avg"`    // average spectrum in dB, 512 points up to Nyquist
	AvgFrom int       `json:"active"` // columns that counted
}

type probeOut struct {
	Streams []struct {
		Codec      string `json:"codec_name"`
		SampleFmt  string `json:"sample_fmt"`
		BitsRaw    string `json:"bits_per_raw_sample"`
		BitsSample int    `json:"bits_per_sample"`
		Rate       string `json:"sample_rate"`
		Channels   int    `json:"channels"`
		Duration   string `json:"duration"`
	} `json:"streams"`
	Format struct {
		Name     string `json:"format_name"`
		Duration string `json:"duration"`
	} `json:"format"`
}

var losslessCodec = map[string]bool{"flac": true, "alac": true, "ape": true, "wavpack": true, "tta": true, "tak": true, "wmalossless": true, "mlp": true, "truehd": true}

func isPCM(c string) bool { return strings.HasPrefix(c, "pcm_") }

// Tools are the two programs needed.
type Tools struct{ FFmpeg, FFprobe string }

func fnum(s string) float64 { v, _ := strconv.ParseFloat(s, 64); return v }

// Analyze checks one file. progress (0..1) is optional.
func Analyze(ctx context.Context, t Tools, path string, progress func(float64)) (*Result, *Spectrum, error) {
	res := &Result{Level: OK, MD5: "skip"}
	cmd := proc.CommandContext(ctx, t.FFprobe, "-v", "error", "-select_streams", "a:0", "-show_entries",
		"stream=codec_name,sample_fmt,bits_per_raw_sample,bits_per_sample,sample_rate,channels,duration:format=format_name,duration", "-of", "json", path)
	raw, err := cmd.Output()
	if ctx.Err() != nil {
		return nil, nil, ctx.Err()
	}
	var po probeOut
	if err != nil || json.Unmarshal(raw, &po) != nil || len(po.Streams) == 0 {
		res.Level = Broken
		res.Summary = "Die Datei lässt sich nicht lesen"
		res.Findings = append(res.Findings, Finding{Broken, "Nicht lesbar", "ffprobe findet in dieser Datei keine Tonspur. Sie ist beschädigt oder gar keine Audiodatei."})
		return res, nil, nil
	}
	st := po.Streams[0]
	res.Codec, res.Format = st.Codec, po.Format.Name
	res.SampleRate, res.Channels = int(fnum(st.Rate)), st.Channels
	res.Duration = fnum(st.Duration)
	if res.Duration == 0 {
		res.Duration = fnum(po.Format.Duration)
	}
	res.BitDepth = int(fnum(st.BitsRaw))
	if res.BitDepth == 0 {
		res.BitDepth = st.BitsSample
	}
	if res.BitDepth == 0 {
		switch st.Codec {
		case "pcm_s16le", "pcm_s16be":
			res.BitDepth = 16
		case "pcm_s24le", "pcm_s24be":
			res.BitDepth = 24
		case "pcm_s32le", "pcm_s32be":
			res.BitDepth = 32
		}
	}
	ext := strings.ToLower(strings.TrimPrefix(filepath.Ext(path), "."))
	var si StreamInfo
	haveSI := false
	if st.Codec == "flac" {
		if x, err := ReadStreamInfo(path); err == nil {
			si, haveSI = x, true
			res.BitDepth = si.BitDepth
			if si.Total > 0 {
				res.Expected = si.Total
				if res.SampleRate > 0 {
					res.Duration = float64(si.Total) / float64(res.SampleRate)
				}
			}
		} else {
			add(res, Finding{Broken, "FLAC-Kopf unlesbar", "Der Kopf (STREAMINFO) der FLAC-Datei ist nicht lesbar: " + err.Error() + "."})
		}
	}
	// stage 1a: is it what the name says?
	lossless := losslessCodec[st.Codec] || isPCM(st.Codec)
	if !lossless {
		name := strings.ToUpper(st.Codec)
		add(res, Finding{Fake, "Kein verlustfreies Format",
			fmt.Sprintf("Die Datei heißt .%s, enthält aber %s. Das ist ein verlustbehaftetes Format: die Datei wurde nur umbenannt oder umverpackt, die verlorenen Daten kommen nie zurück. Eine Umwandlung in FLAC würde sie nur größer machen.", ext, name)})
	}

	// stage 1b + 2: decode everything once
	channels := res.Channels
	if channels < 1 {
		channels = 1
	}
	rate := res.SampleRate
	if rate <= 0 {
		rate = 44100
	}
	total := res.Expected
	if total == 0 {
		total = int64(res.Duration * float64(rate))
	}
	if total < 1 {
		total = int64(rate) * 60
	}
	frames := int(total / fftN)
	if frames > maxFrames {
		frames = maxFrames
	}
	if frames < 1 {
		frames = 1
	}
	starts := make([]int64, frames)
	for k := range starts {
		if frames > 1 {
			starts[k] = int64(k) * (total - fftN) / int64(frames-1)
		}
		if starts[k] < 0 {
			starts[k] = 0
		}
	}
	plan := newPlan(fftN)
	nb := fftN / 2
	sum := make([]float64, nb)
	var cols [][]byte
	var quiet []bool
	active := 0

	cmd = proc.CommandContext(ctx, t.FFmpeg, "-v", "error", "-nostdin", "-i", path, "-map", "0:a:0", "-vn", "-f", "s32le", "-acodec", "pcm_s32le", "-")
	stdout, _ := cmd.StdoutPipe()
	var errBuf strings.Builder
	cmd.Stderr = &limitWriter{w: &errBuf, max: 2000}
	if err := cmd.Start(); err != nil {
		return nil, nil, err
	}
	br := bufio.NewReaderSize(stdout, 1<<20)
	bps := res.BitDepth
	md5ok := res.Codec == "flac" && haveSI && (bps == 16 || bps == 24) && channels <= 2
	hasher := md5.New()
	bytesPer := bps / 8
	chunk := make([]byte, 4*channels*8192)
	var n int64 // sample frames decoded
	var orAll uint32
	var cur []float64
	next := 0
	pcm := make([]byte, 0, 3*channels*8192)
	for {
		m, err := io.ReadFull(br, chunk)
		if m >= 4*channels {
			m -= m % (4 * channels)
			pcm = pcm[:0]
			for i := 0; i < m; i += 4 * channels {
				var mono float64
				for c := 0; c < channels; c++ {
					v := int32(binary.LittleEndian.Uint32(chunk[i+4*c:]))
					if bps >= 8 && bps <= 32 {
						orAll |= uint32(v >> uint(32-bps))
					} else {
						orAll |= uint32(v)
					}
					if c < 2 {
						mono += float64(v) / 2147483648
					}
					if md5ok {
						w := v >> uint(32-bps)
						pcm = append(pcm, byte(w), byte(w>>8))
						if bytesPer == 3 {
							pcm = append(pcm, byte(w>>16))
						}
					}
				}
				if channels > 1 {
					mono /= 2
				}
				if cur != nil {
					cur = append(cur, mono)
					if len(cur) == fftN {
						addFrame(plan, cur, nb, sum, &cols, &quiet, &active)
						cur = nil
					}
				} else if next < frames && n >= starts[next] {
					cur = append(make([]float64, 0, fftN), mono)
					next++
				}
				n++
			}
			if md5ok {
				hasher.Write(pcm)
			}
			if progress != nil && total > 0 {
				progress(math.Min(0.99, float64(n)/float64(total)))
			}
		}
		if err != nil {
			break
		}
	}
	if cur != nil && len(cur) > fftN/4 {
		addFrame(plan, cur, nb, sum, &cols, &quiet, &active)
	}
	io.Copy(io.Discard, br)
	werr := cmd.Wait()
	if ctx.Err() != nil {
		return nil, nil, ctx.Err()
	}
	res.Samples = n
	errText := strings.TrimSpace(errBuf.String())
	damaged := false

	if res.Codec == "flac" && haveSI && si.Total > 0 && n != si.Total {
		damaged = true
		add(res, Finding{Broken, "Zu wenig Audio (abgeschnitten oder beschädigt)",
			fmt.Sprintf("Laut Kopf der Datei hätte sie %s Samples (%s), beim Dekodieren kamen aber %s heraus. Die Datei ist abgeschnitten oder beschädigt, zum Beispiel durch einen abgebrochenen Download oder Kopiervorgang.", num(si.Total), dur(float64(si.Total)/float64(rate)), num(n))})
	}
	if md5ok {
		if !si.HasMD5 {
			res.MD5 = "none"
			add(res, Finding{Hint, "Keine Prüfsumme gespeichert", "Der Encoder hat die MD5-Prüfsumme des Tons nicht in die Datei geschrieben; ob der Ton unversehrt ist, lässt sich hier nicht belegen (das Dekodieren selbst lief ohne Fehler)."})
			if werr != nil || errText != "" {
				damaged = true
			}
		} else if !damaged || n == si.Total {
			var got [16]byte
			copy(got[:], hasher.Sum(nil))
			if got == si.MD5 {
				res.MD5 = "ok"
			} else {
				res.MD5 = "bad"
				damaged = true
				add(res, Finding{Broken, "Prüfsumme stimmt nicht", "Die Prüfsumme (MD5) des dekodierten Tons passt nicht zu der, die der Encoder in der Datei gespeichert hat (" + hex.EncodeToString(si.MD5[:4]) + "… erwartet). Die Datei wurde nach dem Erzeugen verändert oder ist beschädigt."})
			}
		} else {
			res.MD5 = "bad"
		}
	}
	if (werr != nil || errText != "") && !damaged {
		lvl := Hint
		if werr != nil {
			lvl = Broken
			damaged = true
		}
		add(res, Finding{lvl, "Dekodierer meldet Fehler", "ffmpeg meldet beim Dekodieren: " + oneLine(errText, 300)})
	}
	if res.MD5 == "ok" {
		add(res, Finding{OK, "Ton unversehrt", "Der dekodierte Ton hat genau die MD5-Prüfsumme, die der Encoder beim Erzeugen gespeichert hat. Die Datei ist nicht beschädigt."})
	}

	// stage 1c: bit depth
	if bps >= 16 && n > 0 {
		if orAll == 0 {
			res.Silent = true
		} else {
			tz := bits.TrailingZeros32(orAll)
			res.EffBits = bps - tz
			if tz >= 8 && res.EffBits >= 1 {
				add(res, Finding{Hint, fmt.Sprintf("%d Bit angegeben, aber nur %d Bit Inhalt", bps, res.EffBits),
					fmt.Sprintf("Die untersten %d Bit jedes Samples sind in der ganzen Datei immer null. Die Datei wurde von %d Bit auf %d Bit „hochgeschraubt“, ohne dass dadurch Information dazukam. Das ist nicht schlimm, aber die Angabe %d Bit ist dann nur Ballast.", tz, res.EffBits, bps, bps)})
			}
		}
	}

	// stage 2: spectrum
	var spec *Spectrum
	if active > 0 && len(cols) > 0 {
		binHz := float64(rate) / float64(fftN)
		avg := make([]float64, nb)
		for i := range avg {
			avg[i] = 10 * math.Log10(sum[i]/float64(active)+1e-18)
		}
		res.Cut = FindCutoff(avg, binHz)
		spec = buildSpectrum(cols, quiet, avg, float64(rate)/2, active, res.Duration)
		judgeSpectrum(res, rate)
	} else if n > 0 {
		res.Silent = true
	}
	if res.Silent {
		add(res, Finding{Hint, "Nur Stille", "In der Datei ist kaum Signal; ein Spektrum lässt sich nicht beurteilen."})
	}
	if res.Level == OK {
		res.Summary = "Sieht verlustfrei aus"
		if res.MD5 == "ok" {
			res.Summary = "Verlustfrei und unversehrt"
		}
	}
	if res.Summary == "" {
		res.Summary = worstTitle(res)
	}
	if progress != nil {
		progress(1)
	}
	return res, spec, nil
}

func worstTitle(r *Result) string {
	best := -1
	t := ""
	for _, f := range r.Findings {
		if rank[f.Level] > best {
			best, t = rank[f.Level], f.Title
		}
	}
	return t
}

func add(r *Result, f Finding) {
	r.Findings = append(r.Findings, f)
	if rank[f.Level] > rank[r.Level] {
		r.Level = f.Level
	}
}

func addFrame(plan *fftPlan, x []float64, nb int, sum []float64, cols *[][]byte, quiet *[]bool, active *int) {
	rms := 0.0
	for _, v := range x {
		rms += v * v
	}
	rms = math.Sqrt(rms / float64(len(x)))
	p := make([]float64, nb)
	plan.power(x, p)
	col := make([]byte, specRows)
	per := nb / specRows
	for r := 0; r < specRows; r++ {
		s := 0.0
		for i := 0; i < per; i++ {
			s += p[r*per+i]
		}
		db := 10 * math.Log10(s/float64(per)+1e-18)
		v := (db - dbLo) / (dbHi - dbLo) * 255
		col[r] = byte(math.Max(0, math.Min(255, v)))
	}
	*cols = append(*cols, col)
	q := rms < math.Pow(10, quietDb/20)
	*quiet = append(*quiet, q)
	if !q {
		*active++
		for i := range p {
			sum[i] += p[i]
		}
	}
}

func buildSpectrum(cols [][]byte, quiet []bool, avg []float64, nyq float64, active int, secs float64) *Spectrum {
	sp := &Spectrum{Rows: specRows, Cols: len(cols), Nyquist: nyq, Secs: secs, DbLo: dbLo, DbHi: dbHi, Quiet: quiet, AvgFrom: active}
	sp.Data = make([]byte, 0, len(cols)*specRows)
	for _, c := range cols {
		sp.Data = append(sp.Data, c...)
	}
	per := len(avg) / avgPoints
	for i := 0; i < avgPoints; i++ {
		s := 0.0
		for j := 0; j < per; j++ {
			s += avg[i*per+j]
		}
		sp.Avg = append(sp.Avg, math.Round(s/float64(per)*10)/10)
	}
	return sp
}

// judgeSpectrum turns the cutoff into findings (pure given res.Cut, sample rate).
func judgeSpectrum(res *Result, rate int) {
	nyq := float64(rate) / 2
	c := res.Cut
	if !c.Found {
		add(res, Finding{OK, "Spektrum reicht bis oben", fmt.Sprintf("Im Spektrum gibt es keinen scharfen Abbruch: die Energie fällt zu den hohen Frequenzen hin langsam ab und reicht bis zur Obergrenze von %s kHz. So sieht eine echte, unverarbeitete Aufnahme aus.", khz(nyq))})
		return
	}
	drop := fmt.Sprintf("%.0f dB", c.Drop)
	wid := fmt.Sprintf("%.0f Hz", math.Round(c.Width/50)*50)
	where := khz(c.Hz) + " kHz"
	real := "Eine echte Aufnahme in CD-Qualität reicht dagegen meist bis 20 kHz und weiter, weil Becken, Obertöne und Rauschen dort noch Spuren hinterlassen."
	strong := c.Sharp
	// upsampled? (high sample rate, but the signal ends far below half of it)
	up, upsampled := 0, false
	if rate >= 48000 && nyq > 23000 {
		switch {
		case c.Hz >= 20800 && c.Hz <= 22700:
			up, upsampled = 44100, true
		case rate >= 88200 && c.Hz > 22700 && c.Hz <= 24600:
			up, upsampled = 48000, true
		case rate >= 88200 && c.Hz > 24600 && c.Hz <= 0.62*nyq:
			upsampled = true
		}
	}
	if upsampled {
		res.UpFrom, res.Upsampled = up, true
		lvl := Hint
		if strong {
			lvl = Suspect
		}
		src := "von 44,1 oder 48 kHz"
		title := "Hochgerechnet von 44,1 oder 48 kHz"
		why := "Dort endet das Signal, wie bei einer Datei mit 44,1 oder 48 kHz Abtastrate"
		if up > 0 {
			src = "von " + khz(float64(up)) + " kHz"
			title = "Hochgerechnet " + src
			why = "Genau dort endet eine Datei mit " + khz(float64(up)) + " kHz Abtastrate (halbe Abtastrate)"
		}
		add(res, Finding{lvl, title,
			fmt.Sprintf("Die Datei hat %s kHz Abtastrate und könnte daher bis %s kHz Signal enthalten. Ab etwa %s fällt der Pegel aber innerhalb von %s um %s ab, darüber ist nur noch Rauschen. %s. Das spricht dafür, dass die Datei %s künstlich auf %s kHz hochgerechnet wurde. Mehr Qualität entsteht dadurch nicht.",
				khz(float64(rate)), khz(nyq), where, wid, drop, why, src, khz(float64(rate)))})
		return
	}
	if c.Hz > nyq-700 {
		add(res, Finding{OK, "Spektrum reicht bis oben", "Der Pegel fällt erst ganz am oberen Rand ab."})
		return
	}
	switch {
	case c.Hz < 19900 && strong:
		res.Guess = Guess(c.Hz)
		add(res, Finding{Suspect, "Scharfer Abbruch bei " + where,
			fmt.Sprintf("Ab %s fällt der Pegel innerhalb von nur %s um %s ab, danach ist praktisch Stille. %s Ein solch glatter Abbruch ist der typische Tiefpass eines MP3- oder AAC-Encoders: %s. Wahrscheinlich entstand die Datei aus einer solchen Datei und wurde danach als FLAC gespeichert. Das FLAC-Format hat die verlorenen Daten nicht zurückgebracht."+hiRate(rate), where, wid, drop, real, res.Guess)})
	case c.Hz < 19900:
		res.Guess = Guess(c.Hz)
		add(res, Finding{Hint, "Abfall bei " + where,
			fmt.Sprintf("Ab etwa %s fällt der Pegel um %s ab (über %s verteilt), danach ist kaum noch Signal. %s Das kann ein Tiefpass von MP3/AAC (%s) sein, aber auch eine alte Aufnahme (Band, Schallplatte, Mono-Quelle) oder ein bewusster Filter. Sicher ist es nicht.", where, drop, wid, real, res.Guess)})
	case strong:
		res.Guess = Guess(c.Hz)
		add(res, Finding{Hint, "Abbruch bei " + where,
			fmt.Sprintf("Ab %s fällt der Pegel innerhalb von %s um %s ab. Das liegt nahe an der Grenze eines MP3 mit hoher Bitrate (256 bis 320 kbit/s, etwa 20 kHz), kann aber auch der Filter einer CD-Aufnahme sein. Hier ist keine Aussage möglich, nur ein Hinweis.", where, wid, drop)})
	default:
		add(res, Finding{OK, "Spektrum unauffällig", "Der Pegel fällt oben langsam ab; das ist bei echten Aufnahmen normal."})
	}
}

func num(v int64) string {
	s := strconv.FormatInt(v, 10)
	var out []byte
	for i := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			out = append(out, '.')
		}
		out = append(out, s[i])
	}
	return string(out)
}

func dur(sec float64) string {
	s := int(sec + 0.5)
	return fmt.Sprintf("%d:%02d", s/60, s%60)
}

func oneLine(s string, max int) string {
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > max {
		s = s[:max] + "…"
	}
	return s
}

type limitWriter struct {
	w   *strings.Builder
	max int
}

func (l *limitWriter) Write(p []byte) (int, error) {
	if l.w.Len() < l.max {
		l.w.Write(p)
	}
	return len(p), nil
}

// hiRate adds a sentence if the file has a high sample rate although the signal ends far below.
func hiRate(rate int) string {
	if rate <= 48000 {
		return ""
	}
	return fmt.Sprintf(" Die hohe Abtastrate von %s kHz bringt hier nichts: sie wurde zusätzlich künstlich hochgerechnet.", khz(float64(rate)))
}
