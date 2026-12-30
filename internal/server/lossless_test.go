package server

import (
	"encoding/json"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"github.com/p5lukas/p5converter/internal/lossless"
)

func TestLosslessRun(t *testing.T) {
	_, ts := newTestServer(t, nil)
	d := t.TempDir()
	good, mp3 := filepath.Join(d, "echt.flac"), filepath.Join(d, "mp3.flac")
	run := func(args ...string) {
		if out, err := exec.Command("ffmpeg", append([]string{"-v", "error", "-y"}, args...)...).CombinedOutput(); err != nil {
			t.Fatalf("%v %s", err, out)
		}
	}
	run("-f", "lavfi", "-i", "anoisesrc=color=pink:amplitude=0.4:sample_rate=44100:duration=8", "-ac", "2", "-sample_fmt", "s16", good)
	run("-i", good, "-c:a", "libmp3lame", "-b:a", "128k", filepath.Join(d, "x.mp3"))
	run("-i", filepath.Join(d, "x.mp3"), mp3)

	if r := post(t, ts, "/api/lossless/start", map[string]any{"paths": []string{}}, nil); r.StatusCode != 400 {
		t.Errorf("ohne Dateien: %d", r.StatusCode)
	}
	if r := post(t, ts, "/api/lossless/start", map[string]any{"paths": []string{filepath.Join(d, "gibt-es-nicht.flac")}}, nil); r.StatusCode != 404 {
		t.Errorf("fehlende Datei: %d", r.StatusCode)
	}
	r := post(t, ts, "/api/lossless/start", map[string]any{"paths": []string{good, mp3}}, nil)
	if r.StatusCode != 200 {
		t.Fatalf("Start: %d", r.StatusCode)
	}
	var st map[string]string
	json.NewDecoder(r.Body).Decode(&st)
	var res LossRun
	for end := time.Now().Add(60 * time.Second); time.Now().Before(end); time.Sleep(200 * time.Millisecond) {
		res = LossRun{}
		getJSON(t, ts, "/api/lossless/"+st["id"], &res)
		if res.Status != "läuft" {
			break
		}
	}
	if res.Status != "fertig" || len(res.Files) != 2 {
		t.Fatalf("Lauf: %+v", res)
	}
	if a, b := res.Files[0].Result, res.Files[1].Result; a == nil || b == nil || a.Level != lossless.OK || b.Level != lossless.Suspect {
		t.Fatalf("Ergebnisse: %+v %+v", a, b)
	}
	var sp lossless.Spectrum
	getJSON(t, ts, "/api/lossless/"+st["id"]+"/1", &sp)
	if sp.Cols < 5 || len(sp.Data) != sp.Cols*sp.Rows || len(sp.Avg) == 0 {
		t.Errorf("Spektrogramm: %d Spalten, %d Bytes", sp.Cols, len(sp.Data))
	}
	if r := post(t, ts, "/api/lossless/"+st["id"]+"/cancel", map[string]any{}, nil); r.StatusCode != 200 {
		t.Errorf("Abbrechen: %d", r.StatusCode)
	}
}
