package build

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"github.com/p5lukas/p5converter/internal/ffmpeg"
)

func vstream(w, h, depth int) *ffmpeg.Stream {
	return &ffmpeg.Stream{Index: 0, Type: "video", Codec: "h264", Width: w, Height: h, BitDepth: depth}
}

func argAfter(args []string, flag string) string {
	for i, a := range args {
		if a == flag && i+1 < len(args) {
			return args[i+1]
		}
	}
	return ""
}

func TestParseX265Extra(t *testing.T) {
	got, err := ParseX265Extra("psy-rd=1.2:no-sao rect --weightb ; ref=4")
	if err != nil {
		t.Fatal(err)
	}
	want := "psy-rd=1.2,sao=0,rect=1,weightb=1,ref=4"
	if strings.Join(got, ",") != want {
		t.Fatalf("got %v want %s", got, want)
	}
	for _, bad := range []string{"csv=/tmp/x", "recon=/tmp/y", "analysis-save=a", "crf=10", "pools=none", "psy-rd=../x", "frame-threads=1", "x;y=1;z", "psy rd=1:=2"} {
		if _, err := ParseX265Extra(bad); err == nil {
			t.Errorf("%q wurde angenommen", bad)
		}
	}
}

func TestX265ArgsBundles(t *testing.T) {
	for _, fine := range FineNames() {
		p := &Plan{}
		a, err := x265Args(Enhance{Fine: fine}, 0, p)
		if err != nil || len(a) == 0 {
			t.Fatalf("%s: %v %v", fine, a, err)
		}
		pa := argAfter(a, "-x265-params")
		for _, must := range []string{"sao=0", "aq-mode=3", "qg-size=16", "weightb=1", "repeat-headers=1", "rc-lookahead=80"} {
			if !strings.Contains(pa, must) {
				t.Errorf("%s: %q fehlt in %s", fine, must, pa)
			}
		}
		if (fine == "anime") != (argAfter(a, "-tune") == "animation") {
			t.Errorf("%s: tune = %q", fine, argAfter(a, "-tune"))
		}
		if len(p.Warnings) != 0 {
			t.Errorf("%s: unerwartete Hinweise %v", fine, p.Warnings)
		}
	}
	// slower presets: warning and psy-rd capped
	p := &Plan{}
	a, _ := x265Args(Enhance{Fine: "film"}, 1, p)
	if !strings.Contains(argAfter(a, "-x265-params"), "psy-rd=1:") || len(p.Warnings) != 1 {
		t.Errorf("psy-rd nicht begrenzt: %s %v", argAfter(a, "-x265-params"), p.Warnings)
	}
	// professional values replace bundle values, no duplicates
	a, err := x265Args(Enhance{Fine: "film", X265: X265Opts{PsyRd: 1.1, AqStrength: 0.9, Deblock: "-2,-2", Extra: "no-sao=1 rect"}}, 0, &Plan{})
	if err != nil {
		t.Fatal(err)
	}
	pa := argAfter(a, "-x265-params")
	for _, must := range []string{"psy-rd=1.1", "aq-strength=0.9", "deblock=-2,-2", "sao=0", "rect=1"} {
		if !strings.Contains(pa, must) {
			t.Errorf("%q fehlt in %s", must, pa)
		}
	}
	for _, k := range []string{"psy-rd=", "aq-strength=", "deblock=", "sao="} {
		if strings.Count(pa, k) != 1 {
			t.Errorf("%s kommt %d× vor: %s", k, strings.Count(pa, k), pa)
		}
	}
	// only professional values, no bundle
	a, err = x265Args(Enhance{X265: X265Opts{PsyRd: 0.5}}, 0, &Plan{})
	if err != nil || argAfter(a, "-x265-params") != "psy-rd=0.5" {
		t.Errorf("nur Profi-Wert: %v %v", a, err)
	}
	for _, bad := range []Enhance{{Fine: "xyz"}, {X265: X265Opts{Deblock: "9,0"}}, {X265: X265Opts{Deblock: "a"}}, {X265: X265Opts{Extra: "recon=x"}}} {
		if _, err := x265Args(bad, 0, &Plan{}); err == nil {
			t.Errorf("%+v wurde angenommen", bad)
		}
	}
	if a, _ := x265Args(Enhance{}, 0, &Plan{}); a != nil {
		t.Errorf("ohne Einstellung: %v", a)
	}
}

func info(vs *ffmpeg.Stream) *ffmpeg.Info {
	return &ffmpeg.Info{Format: "matroska", Duration: 10, Streams: []ffmpeg.Stream{*vs}}
}

func TestBuildVideoEnhanceCPU(t *testing.T) {
	vs := vstream(1920, 1080, 8)
	o := VideoOpts{Codec: "hevc", Backend: "cpu", CRF: 21, Preset: "slow", Container: "mkv",
		Enhance: Enhance{Fine: "film", Crop: true, CropRect: "1920:800:0:140", Denoise: "light", Deband: true}}
	pl, err := BuildVideo(info(vs), o, Overrides{}, "in.mkv", "out.mkv")
	if err != nil {
		t.Fatal(err)
	}
	vf := argAfter(pl.Args, "-vf")
	i := func(s string) int { return strings.Index(vf, s) }
	if !(i("crop=1920:800:0:140") >= 0 && i("hqdn3d") > i("crop=") && i("deband") > i("hqdn3d") && strings.HasSuffix(vf, "format=yuv420p10le")) {
		t.Errorf("Filterkette: %s", vf)
	}
	if !pl.TenBit {
		t.Error("Feintuning sollte 10 Bit erzwingen")
	}
	if !strings.Contains(argAfter(pl.Args, "-x265-params"), "psy-rd=1.5") {
		t.Errorf("x265-params fehlen: %v", pl.Args)
	}
	// resize uses the cropped size for the "never upscale" rule
	o.Height = 800
	o.Enhance.Deband = false
	pl, _ = BuildVideo(info(vs), o, Overrides{}, "in.mkv", "out.mkv")
	if strings.Contains(argAfter(pl.Args, "-vf"), "scale=-2:800") {
		t.Errorf("skaliert obwohl schon 800 hoch: %s", argAfter(pl.Args, "-vf"))
	}
	// bit depth stays the user's choice when it is set
	o.BitDepth = 8
	pl, _ = BuildVideo(info(vs), o, Overrides{}, "in.mkv", "out.mkv")
	if pl.TenBit {
		t.Error("8 Bit gewählt, aber 10 Bit verwendet")
	}
}

func TestBuildVideoEnhanceOtherEncoders(t *testing.T) {
	vs := vstream(1280, 720, 8)
	// fine tuning only for cpu hevc
	for _, o := range []VideoOpts{
		{Codec: "h264", Backend: "cpu", CRF: 21, Preset: "slow", Enhance: Enhance{Fine: "film"}},
		{Codec: "hevc", Backend: "nvenc", CRF: 24, Preset: "slow", Enhance: Enhance{Fine: "anime"}},
	} {
		pl, err := BuildVideo(info(vs), o, Overrides{}, "in.mkv", "out.mkv")
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(strings.Join(pl.Args, " "), "x265-params") || len(pl.Warnings) == 0 {
			t.Errorf("%s/%s: x265 Parameter oder Hinweis falsch: %v", o.Codec, o.Backend, pl.Warnings)
		}
	}
	// hardware decode + software filters: the frames must be copied back (no "full" GPU chain)
	o := VideoOpts{Codec: "hevc", Backend: "qsv", CRF: 24, Preset: "slow", HWDecode: true, Enhance: Enhance{Denoise: "light"}}
	pl, err := BuildVideo(info(vs), o, Overrides{}, "in.mkv", "out.mkv")
	if err != nil {
		t.Fatal(err)
	}
	vf := argAfter(pl.Args, "-vf")
	if !strings.HasPrefix(vf, "hwdownload,format=nv12,hqdn3d") || strings.Contains(vf, "vpp_qsv") {
		t.Errorf("QSV-Kette: %s", vf)
	}
}

func TestBuildVideoTonemap(t *testing.T) {
	hdr := vstream(1920, 1080, 10)
	hdr.ColorTransfer, hdr.ColorPrimaries, hdr.ColorSpace = "smpte2084", "bt2020", "bt2020nc"
	o := VideoOpts{Codec: "hevc", Backend: "cpu", CRF: 21, Preset: "slow", Enhance: Enhance{Tonemap: true}}
	pl, err := BuildVideo(info(hdr), o, Overrides{}, "in.mkv", "out.mkv")
	if err != nil {
		t.Fatal(err)
	}
	vf := argAfter(pl.Args, "-vf")
	if !pl.Tonemapped || !strings.Contains(vf, "tonemap=tonemap=hable") || !strings.Contains(vf, "tin=smpte2084") || argAfter(pl.Args, "-color_trc") != "bt709" {
		t.Errorf("Tonemapping: %v %s", pl.Tonemapped, vf)
	}
	// SDR source: skipped with a note
	pl, _ = BuildVideo(info(vstream(1920, 1080, 8)), o, Overrides{}, "in.mkv", "out.mkv")
	if pl.Tonemapped || strings.Contains(argAfter(pl.Args, "-vf"), "tonemap") || len(pl.Warnings) == 0 {
		t.Errorf("SDR-Quelle: %v %v", pl.Warnings, argAfter(pl.Args, "-vf"))
	}
}

func TestEnhanceMissing(t *testing.T) {
	e := Enhance{Crop: true, Denoise: "strong", Tonemap: true, Deint: "auto"}
	have := map[string]bool{"crop": true, "cropdetect": true, "nlmeans": true, "zscale": true, "idet": true, "bwdif": true, "fieldmatch": true, "yadif": true, "decimate": true}
	if m := e.Missing(have); len(m) != 1 || m[0] != "tonemap" {
		t.Errorf("fehlend: %v", m)
	}
	if m := (Enhance{}).Missing(nil); len(m) != 0 {
		t.Errorf("ohne Optionen fehlt nichts: %v", m)
	}
}

// Real ffmpeg: every option really produces a playable file with the expected properties.
func TestEnhanceIntegration(t *testing.T) {
	tl := tools(t)
	have := tl.Filters()
	dir := t.TempDir()
	src := filepath.Join(dir, "src.mp4")
	run(t, tl, "-f", "lavfi", "-i", "testsrc2=s=640x360:r=24:d=2", "-vf", "drawbox=0:0:640:50:black:fill,drawbox=0:310:640:50:black:fill",
		"-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", src)
	inf, err := tl.Probe(context.Background(), src)
	if err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name  string
		e     Enhance
		codec string
		h     int
		pix   string
	}{
		{"film", Enhance{Fine: "film"}, "hevc", 360, "yuv420p10le"},
		{"anime", Enhance{Fine: "anime"}, "hevc", 360, "yuv420p10le"},
		{"profi", Enhance{X265: X265Opts{PsyRd: 0.8, Deblock: "-1,-1", Extra: "no-sao rect"}}, "hevc", 360, "yuv420p"},
		{"crop", Enhance{Crop: true, CropRect: "640:260:0:50"}, "h264", 260, "yuv420p"},
		{"denoise-leicht", Enhance{Denoise: "light"}, "h264", 360, "yuv420p"},
		{"denoise-mittel", Enhance{Denoise: "medium"}, "h264", 360, "yuv420p"},
		{"denoise-stark", Enhance{Denoise: "strong"}, "h264", 360, "yuv420p"},
		{"entbanden", Enhance{Deband: true}, "hevc", 360, "yuv420p"},
		{"alles", Enhance{Fine: "film", Crop: true, CropRect: "640:260:0:50", Denoise: "light", Deband: true}, "hevc", 260, "yuv420p10le"},
	}
	for _, c := range tests {
		t.Run(c.name, func(t *testing.T) {
			if m := c.e.Missing(have); len(m) > 0 && !(c.e.CropRect != "" && len(m) == 1 && m[0] == "cropdetect") {
				t.Skipf("Filter fehlen im ffmpeg: %v", m)
			}
			out := filepath.Join(dir, c.name+".mkv")
			pl, err := BuildVideo(inf, VideoOpts{Codec: c.codec, Backend: "cpu", CRF: 28, Preset: "veryfast", Container: "mkv", Enhance: c.e}, Overrides{}, src, out)
			if err != nil {
				t.Fatal(err)
			}
			run(t, tl, pl.Args[6:]...) // ohne -hide_banner -nostdin -y -progress pipe:1 -nostats
			oi, err := tl.Probe(context.Background(), out)
			if err != nil {
				t.Fatal(err)
			}
			v := oi.FirstVideo()
			if v == nil || v.Height != c.h || v.PixFmt != c.pix {
				t.Errorf("Ergebnis %+v, erwartet %dp %s", v, c.h, c.pix)
			}
		})
	}
}
