package build

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/p5lukas/p5converter/internal/ffmpeg"
)

// Place says for one step of a conversion where it runs. CPU marks the steps the processor does, so the page can say
// plainly what is slow and why.
type Place struct {
	Step  string `json:"step"`
	Where string `json:"where"`
	Why   string `json:"why,omitempty"`
	CPU   bool   `json:"cpu"`
}

var backendNames = map[string]string{"cpu": "CPU", "qsv": "Quick Sync", "nvenc": "NVIDIA NVENC", "vaapi": "VAAPI", "amf": "AMD AMF"}

func has(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

// vppEnh is the part of the picture options Quick Sync does itself inside vpp_qsv (the frames never leave the GPU).
type vppEnh struct {
	crop    string // "w:h:x:y"
	deint   bool   // advanced deinterlacing
	denoise int    // 0 = off, else 1..100
}

func (g vppEnh) any() bool { return g.crop != "" || g.deint || g.denoise > 0 }

// vppDenoise maps the three levels to the strength of vpp_qsv (0..100); the values are mild on purpose.
var vppDenoise = map[string]int{"light": 20, "medium": 45}

// splitVPP separates what Quick Sync can do (and the detection confirmed) from the rest, which needs software filters.
func splitVPP(e Enhance, avail []string, planOnly bool) (g vppEnh, rest Enhance) {
	rest = e
	if e.Crop && e.CropRect != "" && has(avail, "crop") {
		if _, _, ok := cropSize(e.CropRect); ok || planOnly {
			g.crop = e.CropRect
			rest.Crop, rest.CropRect = false, ""
		}
	}
	if e.DeintMode == "bwdif" && has(avail, "deint") {
		g.deint = true
		rest.DeintMode = ""
	}
	if v, ok := vppDenoise[e.Denoise]; ok && has(avail, "denoise") {
		g.denoise = v
		rest.Denoise = ""
	}
	return g, rest
}

// vppArgs turns the GPU part into vpp_qsv options. width/height are the output size when the picture is resized.
func (g vppEnh) args(scaleW, scaleH int) []string {
	var a []string
	if g.crop != "" {
		if p := strings.Split(g.crop, ":"); len(p) == 4 {
			a = append(a, "cw="+p[0], "ch="+p[1], "cx="+p[2], "cy="+p[3])
		}
	}
	if g.deint {
		a = append(a, "deinterlace=2")
	}
	if g.denoise > 0 {
		a = append(a, "denoise="+strconv.Itoa(g.denoise))
	}
	if scaleW > 0 && scaleH > 0 {
		a = append(a, fmt.Sprintf("w=%d", scaleW), fmt.Sprintf("h=%d", scaleH))
	}
	return a
}

// qsvTuneOptions are the Quick Sync quality-pack options in the order they are tried; the detection keeps those that the driver
// accepts. A pack is only a few switches of the Intel encoder: it is not the same as the x265 values.
var qsvTuneOptions = []struct {
	Name string
	Args []string
}{
	{"bf", []string{"-bf", "4"}},
	{"refs", []string{"-refs", "4"}},
	{"b_strategy", []string{"-b_strategy", "1"}},
	{"adaptive_i", []string{"-adaptive_i", "1"}},
	{"adaptive_b", []string{"-adaptive_b", "1"}},
	{"extbrc", []string{"-extbrc", "1"}},
	{"look_ahead", []string{"-look_ahead", "1", "-look_ahead_depth", "40"}},
}

// QsvTuneProbe returns the pack's options with their arguments in trial order (for the hardware detection).
func QsvTuneProbe() []struct {
	Name string
	Args []string
} {
	return qsvTuneOptions
}

// QsvTuneNames lists the pack's options in trial order (hardware detection and tests).
func QsvTuneNames() []string {
	var n []string
	for _, o := range qsvTuneOptions {
		n = append(n, o.Name)
	}
	return n
}

// QsvTuneArgs returns the ffmpeg arguments of the named options (in pack order; unknown names are ignored).
func QsvTuneArgs(names []string) []string {
	var a []string
	for _, o := range qsvTuneOptions {
		if has(names, o.Name) {
			a = append(a, o.Args...)
		}
	}
	return a
}

// buildWhere writes down where each step runs. gpuF = the filters named in g run inside vpp_qsv; dl = frames were copied back.
func buildWhere(o VideoOpts, e Enhance, vs *ffmpeg.Stream, plan *Plan, g vppEnh, swFilters bool, scaleH int, qsvTune bool) []Place {
	gpu := o.Backend != "cpu"
	hwName := backendNames[o.Backend]
	var out []Place
	add := func(step, where, why string, cpu bool) { out = append(out, Place{step, where, why, cpu}) }

	switch {
	case !gpu:
		add("Lesen", "CPU", "", true)
	case o.HWDecode:
		add("Lesen", hwName, "", false)
	default:
		add("Lesen", "CPU", "Hardware-Decoding ist aus oder bei dieser Datei nicht möglich", true)
	}
	// why a software filter runs on the CPU although a GPU encoder is chosen
	swWhy := func(name string, gpuCapable bool) string {
		if !gpu {
			return ""
		}
		switch {
		case o.Backend != "qsv" || !o.HWDecode:
			return "Filter laufen auf der CPU"
		case gpuCapable && !has(o.GPUFilters, name):
			return "Quick-Sync-Filter für „" + name + "“ auf diesem System nicht bestätigt"
		case gpuCapable:
			return "andere Optionen brauchen die CPU, dann rechnen alle Filter dort"
		}
		return "dafür gibt es keinen Quick-Sync-Filter, das Bild wird zurück in den Arbeitsspeicher geholt"
	}
	step := func(label, filter string, onGPU, gpuCapable bool) {
		if onGPU {
			add(label, hwName, "", false)
		} else {
			add(label, "CPU", swWhy(filter, gpuCapable), true)
		}
	}
	if (e.Crop && e.CropRect != "") || (o.PlanOnly && e.Crop) {
		step("Schwarze Ränder", "crop", g.crop != "", true)
	}
	if e.DeintMode != "" || (o.PlanOnly && e.Deint != "") {
		if e.DeintMode == "ivtc" {
			step("Zeilensprung/Telecine", "deint", false, false)
		} else {
			step("Zeilensprung", "deint", g.deint, true)
			if o.PlanOnly && gpu {
				out[len(out)-1].Why = strings.TrimSpace(out[len(out)-1].Why + " Hat die Datei Telecine, rechnet die CPU.")
			}
		}
	}
	if plan.Tonemapped {
		step("HDR → SDR", "tonemap", false, false)
	}
	switch e.Denoise {
	case "light", "medium":
		step("Rauschen mindern", "denoise", g.denoise > 0, true)
	case "strong":
		step("Rauschen mindern (stark)", "denoise", false, false)
	}
	if scaleH > 0 {
		onGPU := gpu && o.Backend == "qsv" && o.HWDecode && !swFilters
		step("Verkleinern", "scale", onGPU, false)
		if !onGPU && gpu {
			out[len(out)-1].Why = ""
			if swFilters {
				out[len(out)-1].Why = "läuft mit den CPU-Filtern"
			}
		}
	}
	if e.Deband {
		step("Verläufe glätten", "deband", false, false)
	}
	enc := plan.Encoder
	if enc == "" {
		enc = backendNames[o.Backend]
	}
	why := ""
	if o.Backend == "cpu" && (e.Fine != "" || !e.X265.empty()) {
		why = "x265-Feintuning"
	}
	if qsvTune {
		why = "Quick-Sync-Qualitätspaket"
	}
	add("Schreiben", backendNames[o.Backend]+" · "+enc, why, o.Backend == "cpu")
	return out
}

// CPUSteps names the steps that run on the CPU although a hardware encoder was chosen (empty for a CPU job).
func CPUSteps(w []Place, backend string) []Place {
	if backend == "cpu" || backend == "copy" {
		return nil
	}
	var out []Place
	for _, p := range w {
		if p.CPU {
			out = append(out, p)
		}
	}
	return out
}
