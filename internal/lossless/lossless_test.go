package lossless

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func need(t *testing.T) {
	t.Helper()
	for _, x := range []string{"ffmpeg", "ffprobe"} {
		if _, err := exec.LookPath(x); err != nil {
			t.Skip(x + " fehlt")
		}
	}
}

func ff(t *testing.T, args ...string) {
	t.Helper()
	if out, err := exec.Command("ffmpeg", append([]string{"-v", "error", "-y"}, args...)...).CombinedOutput(); err != nil {
		t.Fatalf("ffmpeg %v: %v %s", args, err, out)
	}
}

func analyze(t *testing.T, path string) (*Result, *Spectrum) {
	t.Helper()
	r, sp, err := Analyze(context.Background(), Tools{"ffmpeg", "ffprobe"}, path, nil)
	if err != nil {
		t.Fatal(err)
	}
	return r, sp
}

func has(r *Result, level, title string) bool {
	for _, f := range r.Findings {
		if f.Level == level && strings.Contains(f.Title, title) {
			return true
		}
	}
	return false
}

func TestRealAndFakeFiles(t *testing.T) {
	need(t)
	d := t.TempDir()
	p := func(n string) string { return filepath.Join(d, n) }
	ff(t, "-f", "lavfi", "-i", "anoisesrc=color=pink:amplitude=0.4:sample_rate=44100:duration=12", "-ac", "2", "-c:a", "flac", "-sample_fmt", "s16", p("true.flac"))

	t.Run("echtes FLAC", func(t *testing.T) {
		r, sp := analyze(t, p("true.flac"))
		if r.Level != OK || r.MD5 != "ok" || r.Cut.Found {
			t.Fatalf("erwartet ok/md5 ok/kein Abbruch: %+v %+v", r, r.Findings)
		}
		if sp == nil || sp.Cols < 10 || len(sp.Data) != sp.Cols*sp.Rows || len(sp.Avg) != avgPoints {
			t.Fatalf("Spektrogramm unvollständig: %+v", sp)
		}
	})
	t.Run("MP3 als FLAC", func(t *testing.T) {
		for _, c := range []struct {
			kbps   string
			lo, hi float64
		}{{"128", 16000, 17600}, {"192", 18200, 19600}} {
			ff(t, "-i", p("true.flac"), "-c:a", "libmp3lame", "-b:a", c.kbps+"k", p("m.mp3"))
			ff(t, "-i", p("m.mp3"), "-c:a", "flac", p("m"+c.kbps+".flac"))
			r, _ := analyze(t, p("m"+c.kbps+".flac"))
			if r.Level != Suspect || !r.Cut.Sharp || r.Cut.Hz < c.lo || r.Cut.Hz > c.hi || r.Guess == "" {
				t.Fatalf("%s kbit/s: %+v %+v", c.kbps, r.Cut, r.Findings)
			}
		}
	})
	t.Run("umbenanntes MP3", func(t *testing.T) {
		ff(t, "-i", p("true.flac"), "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", p("fake.flac"))
		r, _ := analyze(t, p("fake.flac"))
		if r.Level != Fake || !has(r, Fake, "Kein verlustfreies Format") {
			t.Fatalf("%+v %+v", r.Level, r.Findings)
		}
	})
	t.Run("hochgerechnet", func(t *testing.T) {
		ff(t, "-i", p("true.flac"), "-ar", "96000", "-c:a", "flac", p("up.flac"))
		r, _ := analyze(t, p("up.flac"))
		if rank[r.Level] < rank[Hint] || !r.Cut.Found || !strings.Contains(r.Findings[len(r.Findings)-1].Title, "Hochgerechnet") {
			t.Fatalf("%+v %+v", r.Cut, r.Findings)
		}
	})
	t.Run("falsche Bittiefe", func(t *testing.T) {
		ff(t, "-i", p("true.flac"), "-sample_fmt", "s32", "-bits_per_raw_sample", "24", "-c:a", "flac", p("f24.flac"))
		r, _ := analyze(t, p("f24.flac"))
		if r.BitDepth != 24 || r.EffBits != 16 || !has(r, Hint, "nur 16 Bit Inhalt") {
			t.Fatalf("bps %d eff %d %+v", r.BitDepth, r.EffBits, r.Findings)
		}
	})
	t.Run("beschädigt", func(t *testing.T) {
		raw, _ := os.ReadFile(p("true.flac"))
		bad := append([]byte(nil), raw...)
		for i := len(bad) / 2; i < len(bad)/2+200; i++ {
			bad[i] ^= 0x5a
		}
		os.WriteFile(p("bad.flac"), bad, 0o644)
		r, _ := analyze(t, p("bad.flac"))
		if r.Level != Broken || r.MD5 == "ok" {
			t.Fatalf("%+v %+v", r.Level, r.Findings)
		}
	})
	t.Run("abgeschnitten", func(t *testing.T) {
		raw, _ := os.ReadFile(p("true.flac"))
		os.WriteFile(p("cut.flac"), raw[:len(raw)*2/3], 0o644)
		r, _ := analyze(t, p("cut.flac"))
		if r.Level != Broken || !has(r, Broken, "Zu wenig Audio") {
			t.Fatalf("%+v %+v", r.Level, r.Findings)
		}
	})
	t.Run("keine Audiodatei", func(t *testing.T) {
		os.WriteFile(p("x.flac"), []byte("das ist kein Ton"), 0o644)
		r, sp := analyze(t, p("x.flac"))
		if r.Level != Broken || sp != nil {
			t.Fatalf("%+v", r)
		}
	})
	t.Run("WAV ohne Prüfsumme", func(t *testing.T) {
		ff(t, "-i", p("true.flac"), p("t.wav"))
		r, _ := analyze(t, p("t.wav"))
		if r.Level != OK || r.MD5 != "skip" {
			t.Fatalf("%+v %+v", r.Level, r.Findings)
		}
	})
}

func TestStreamInfo(t *testing.T) {
	// 44,1 kHz, 2 Kanäle, 16 Bit, 441000 Samples, MD5 = 00 01 02 …
	b := []byte("fLaC")
	b = append(b, 0x00, 0, 0, 34)
	si := make([]byte, 34)
	si[10], si[11], si[12] = 0x0a, 0xc4, 0x42 // 44100 = 0x0AC44, Kanäle-1 = 1, Bit-Tiefe-1 = 15 (oberes Bit in Byte 12)
	si[13] = 0xf0 | 0x00
	si[14], si[15], si[16], si[17] = 0, 0x06, 0xba, 0xa8 // 441000
	for i := 0; i < 16; i++ {
		si[18+i] = byte(i + 1)
	}
	p := filepath.Join(t.TempDir(), "a.flac")
	os.WriteFile(p, append(b, si...), 0o644)
	got, err := ReadStreamInfo(p)
	if err != nil {
		t.Fatal(err)
	}
	if got.SampleRate != 44100 || got.Channels != 2 || got.BitDepth != 16 || got.Total != 441000 || !got.HasMD5 || got.MD5[0] != 1 {
		t.Fatalf("%+v", got)
	}
	os.WriteFile(p, []byte("RIFF....WAVE"), 0o644)
	if _, err := ReadStreamInfo(p); err == nil {
		t.Fatal("Fehler erwartet")
	}
}

// synthetic spectrum: flat body, then a cliff
func synth(binHz float64, n int, cliff, width, body, floor float64) []float64 {
	db := make([]float64, n)
	for i := range db {
		f := float64(i) * binHz
		switch {
		case f < cliff-width/2:
			db[i] = body
		case f > cliff+width/2:
			db[i] = floor
		default:
			db[i] = body + (floor-body)*(f-(cliff-width/2))/width
		}
	}
	return db
}

func TestFindCutoffSynthetic(t *testing.T) {
	bin := 44100.0 / 4096
	c := FindCutoff(synth(bin, 2048, 16000, 400, -60, -130), bin)
	if !c.Found || !c.Sharp || c.Hz < 15800 || c.Hz > 16200 || c.Drop < 60 {
		t.Fatalf("%+v", c)
	}
	// langsamer Abfall ohne Stufe: kein Abbruch
	slow := make([]float64, 2048)
	for i := range slow {
		slow[i] = -50 - float64(i)*bin/1000*2.5
	}
	if c := FindCutoff(slow, bin); c.Found && c.Sharp {
		t.Fatalf("falscher Alarm: %+v", c)
	}
	// reicht bis oben
	if c := FindCutoff(synth(bin, 2048, 99000, 400, -60, -130), bin); c.Found {
		t.Fatalf("falscher Alarm: %+v", c)
	}
}

func TestJudgeSpectrumLevels(t *testing.T) {
	mk := func(rate int, hz, width, drop float64) *Result {
		r := &Result{Level: OK, Cut: Cut{Found: true, Hz: hz, Width: width, Drop: drop, Sharp: width <= 1200 && drop >= 25}}
		judgeSpectrum(r, rate)
		return r
	}
	if r := mk(44100, 16000, 400, 80); r.Level != Suspect || !strings.Contains(r.Guess, "128") {
		t.Fatalf("%+v", r)
	}
	if r := mk(44100, 16000, 2200, 30); r.Level != Hint {
		t.Fatalf("weicher Abfall: %+v", r)
	}
	if r := mk(44100, 20400, 400, 80); r.Level != Hint {
		t.Fatalf("20 kHz: %+v", r)
	}
	if r := mk(96000, 22000, 400, 80); r.Level != Suspect || r.UpFrom != 44100 {
		t.Fatalf("96k aus 44,1: %+v", r)
	}
	if r := mk(96000, 23900, 400, 80); r.Level != Suspect || r.UpFrom != 48000 {
		t.Fatalf("96k aus 48: %+v", r)
	}
	if r := mk(48000, 22000, 400, 80); r.UpFrom != 44100 {
		t.Fatalf("48k aus 44,1: %+v", r)
	}
}
