package build

import (
	"strings"
	"testing"
)

func qsvOpts(e Enhance) VideoOpts {
	return VideoOpts{Codec: "hevc", Backend: "qsv", CRF: 21, Preset: "medium", HWDecode: true, HWDecodeMode: "full",
		GPUFilters: []string{"crop", "deint", "denoise"}, QsvTune: []string{"bf", "refs", "look_ahead"}, Enhance: e}
}

func whereOf(pl *Plan, step string) *Place {
	for i := range pl.Where {
		if pl.Where[i].Step == step {
			return &pl.Where[i]
		}
	}
	return nil
}

// crop, bwdif and light denoising run inside vpp_qsv: the frames stay on the GPU, nothing runs on the CPU.
func TestQsvFiltersOnGPU(t *testing.T) {
	o := qsvOpts(Enhance{Crop: true, CropRect: "1920:800:0:140", Deint: "auto", DeintMode: "bwdif", Denoise: "light"})
	pl, err := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if err != nil {
		t.Fatal(err)
	}
	vf := argAfter(pl.Args, "-vf")
	for _, w := range []string{"vpp_qsv=", "cw=1920", "ch=800", "cx=0", "cy=140", "deinterlace=2", "denoise=20"} {
		if !strings.Contains(vf, w) {
			t.Errorf("vpp_qsv fehlt %q: %s", w, vf)
		}
	}
	if strings.Contains(vf, "hwdownload") || strings.Contains(vf, "crop=") || strings.Contains(vf, "hqdn3d") || strings.Contains(vf, "bwdif") {
		t.Errorf("Software-Filter in der GPU-Kette: %s", vf)
	}
	if !strings.Contains(strings.Join(pl.Args, " "), "-hwaccel qsv") {
		t.Errorf("Hardware-Decoding fehlt: %v", pl.Args)
	}
	if n := CPUSteps(pl.Where, "qsv"); len(n) != 0 {
		t.Errorf("nichts soll auf der CPU laufen: %+v", n)
	}
	for _, st := range []string{"Lesen", "Schwarze Ränder", "Zeilensprung", "Rauschen mindern", "Schreiben"} {
		if p := whereOf(pl, st); p == nil || p.CPU {
			t.Errorf("%s: %+v", st, p)
		}
	}
	// with a resize the output size is given once
	o.Height = 540
	pl, _ = BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if vf = argAfter(pl.Args, "-vf"); !strings.Contains(vf, "w=1280") && !strings.Contains(vf, "h=540") {
		t.Errorf("Größe: %s", vf)
	}
}

// one option the GPU cannot do (deband) moves ALL filters to the CPU and the plan says so, with the reason.
func TestQsvMixedFiltersGoToCPU(t *testing.T) {
	o := qsvOpts(Enhance{Crop: true, CropRect: "1920:800:0:140", Deband: true})
	pl, _ := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	vf := argAfter(pl.Args, "-vf")
	if !strings.HasPrefix(vf, "hwdownload,format=nv12,crop=1920:800:0:140") || strings.Contains(vf, "vpp_qsv=cw") {
		t.Errorf("Kette: %s", vf)
	}
	cpu := CPUSteps(pl.Where, "qsv")
	if len(cpu) != 2 || cpu[0].Why == "" || cpu[1].Why == "" {
		t.Fatalf("CPU-Schritte: %+v", cpu)
	}
	if p := whereOf(pl, "Schwarze Ränder"); p == nil || !strings.Contains(p.Why, "andere Optionen") {
		t.Errorf("Grund für Ränder: %+v", p)
	}
	if p := whereOf(pl, "Schreiben"); p == nil || p.CPU || !strings.HasPrefix(p.Where, "Quick Sync") {
		t.Errorf("Schreiben: %+v", p)
	}
}

// the detection did not confirm the Quick Sync filters: crop runs on the CPU and the plan names that reason.
func TestQsvFiltersNotConfirmed(t *testing.T) {
	o := qsvOpts(Enhance{Crop: true, CropRect: "1920:800:0:140"})
	o.GPUFilters = nil
	pl, _ := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if p := whereOf(pl, "Schwarze Ränder"); p == nil || !p.CPU || !strings.Contains(p.Why, "nicht bestätigt") {
		t.Errorf("Grund: %+v", p)
	}
	// telecine (inverse telecine) has no GPU filter
	o = qsvOpts(Enhance{Deint: "auto", DeintMode: "ivtc"})
	pl, _ = BuildVideo(info(vstream(720, 480, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if p := whereOf(pl, "Zeilensprung/Telecine"); p == nil || !p.CPU || !strings.Contains(p.Why, "keinen Quick-Sync-Filter") {
		t.Errorf("Telecine: %+v", p)
	}
}

func TestQsvTune(t *testing.T) {
	o := qsvOpts(Enhance{QsvTune: true})
	o.Preset = "slow"
	pl, _ := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	line := strings.Join(pl.Args, " ")
	for _, w := range []string{"-preset veryslow", "-bf 4", "-refs 4", "-look_ahead 1 -look_ahead_depth 40"} {
		if !strings.Contains(line, w) {
			t.Errorf("fehlt %q: %s", w, line)
		}
	}
	if strings.Contains(line, "b_strategy") || strings.Contains(line, "extbrc") {
		t.Errorf("nicht bestätigte Optionen dürfen nicht dabei sein: %s", line)
	}
	if p := whereOf(pl, "Schreiben"); p == nil || !strings.Contains(p.Why, "Qualitätspaket") {
		t.Errorf("Plan nennt das Paket nicht: %+v", p)
	}
	// nothing confirmed: skipped with a note
	o.QsvTune = nil
	pl, _ = BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if strings.Contains(strings.Join(pl.Args, " "), "-bf") || len(pl.Warnings) == 0 {
		t.Errorf("ohne bestätigte Optionen: %v %v", pl.Args, pl.Warnings)
	}
	// other encoder: skipped with a note
	o = VideoOpts{Codec: "hevc", Backend: "cpu", CRF: 21, Preset: "slow", Enhance: Enhance{QsvTune: true}}
	pl, _ = BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if len(pl.Warnings) == 0 || strings.Contains(strings.Join(pl.Args, " "), "look_ahead") {
		t.Errorf("CPU: %v", pl.Warnings)
	}
}

// the plan before the start (no file looked at) assumes the options apply and says that telecine would need the CPU.
func TestPlanOnly(t *testing.T) {
	o := qsvOpts(Enhance{Crop: true, Deint: "auto", Denoise: "strong"})
	o.PlanOnly = true
	pl, err := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if err != nil {
		t.Fatal(err)
	}
	if p := whereOf(pl, "Rauschen mindern (stark)"); p == nil || !p.CPU {
		t.Errorf("starkes Entrauschen: %+v", p)
	}
	if len(CPUSteps(pl.Where, "qsv")) != 3 { // everything runs on the CPU once one step needs it
		t.Errorf("Schritte: %+v", pl.Where)
	}
	o = qsvOpts(Enhance{Deint: "auto"})
	o.PlanOnly = true
	pl, _ = BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if p := whereOf(pl, "Zeilensprung"); p == nil || p.CPU || !strings.Contains(p.Why, "Telecine") {
		t.Errorf("Zeilensprung: %+v", p)
	}
}

// a plain CPU job has no CPU "surprises": CPUSteps stays empty, the steps still all say CPU.
func TestWhereCPUJob(t *testing.T) {
	o := VideoOpts{Codec: "hevc", Backend: "cpu", CRF: 21, Preset: "slow", Enhance: Enhance{Fine: "film"}}
	pl, _ := BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if len(CPUSteps(pl.Where, "cpu")) != 0 {
		t.Error("CPU-Auftrag ist keine Überraschung")
	}
	if p := whereOf(pl, "Schreiben"); p == nil || !p.CPU || !strings.Contains(p.Why, "x265") {
		t.Errorf("Schreiben: %+v", p)
	}
}
