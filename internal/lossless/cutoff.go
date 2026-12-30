package lossless

import (
	"fmt"
	"math"
	"strings"
)

// Cut describes a sharp drop in the average spectrum.
type Cut struct {
	Found bool    `json:"found"`
	Hz    float64 `json:"hz"`    // where the level falls halfway
	Drop  float64 `json:"drop"`  // dB between the level below and above
	Width float64 `json:"width"` // Hz the fall takes (90 % → 10 %)
	Body  float64 `json:"body"`  // dB just below the cutoff
	Floor float64 `json:"floor"` // dB above the cutoff
	Sharp bool    `json:"sharp"` // steep like an encoder low-pass
}

func bandMean(db []float64, binHz, f1, f2 float64) (float64, int) {
	i1, i2 := int(math.Ceil(f1/binHz)), int(math.Floor(f2/binHz))
	if i1 < 0 {
		i1 = 0
	}
	if i2 >= len(db) {
		i2 = len(db) - 1
	}
	if i2 < i1 {
		return 0, 0
	}
	s := 0.0
	for i := i1; i <= i2; i++ {
		s += db[i]
	}
	return s / float64(i2-i1+1), i2 - i1 + 1
}

func smooth(db []float64, w int) []float64 {
	out := make([]float64, len(db))
	for i := range db {
		a, b := i-w, i+w
		if a < 0 {
			a = 0
		}
		if b >= len(db) {
			b = len(db) - 1
		}
		s := 0.0
		for j := a; j <= b; j++ {
			s += db[j]
		}
		out[i] = s / float64(b-a+1)
	}
	return out
}

// FindCutoff searches the average spectrum (dB per bin, bin width binHz) for the steepest drop of the level
// between 8 kHz and the top. A drop counts if the level stays low above it.
func FindCutoff(db []float64, binHz float64) Cut {
	var best Cut
	if len(db) < 64 || binHz <= 0 {
		return best
	}
	nyq := binHz * float64(len(db))
	sm := smooth(db, 4)
	// all candidates; the LOWEST clear drop counts (above an upsampling edge a second drop of a noise floor can follow)
	type cand struct{ f, drop, low, up float64 }
	var cands []cand
	for f := 8000.0; f <= nyq-700; f += 50 {
		low, n1 := bandMean(sm, binHz, f-1500, f-300)
		up, n2 := bandMean(sm, binHz, f+300, math.Min(f+1500, nyq-binHz))
		if n1 < 8 || n2 < 4 {
			continue
		}
		drop := low - up
		if drop < 15 {
			continue
		}
		// above the drop nothing may come back (everything higher stays clearly below the level before the drop)
		if far, n := bandMean(sm, binHz, f+1500, nyq-binHz); n > 4 && far > low-12 {
			continue
		}
		cands = append(cands, cand{f, drop, low, up})
	}
	if len(cands) == 0 {
		return best
	}
	pick := -1
	for i := 0; i < len(cands) && pick < 0; i++ {
		// first group of neighbours whose peak is a clear drop
		j, peak := i, i
		for j+1 < len(cands) && cands[j+1].f-cands[j].f < 400 {
			j++
			if cands[j].drop > cands[peak].drop {
				peak = j
			}
		}
		if cands[peak].drop >= 25 {
			pick = peak
		}
		i = j
	}
	if pick < 0 {
		for i, c := range cands {
			if pick < 0 || c.drop > cands[pick].drop {
				pick = i
			}
		}
	}
	c0 := cands[pick]
	best = Cut{Found: true, Hz: c0.f, Drop: c0.drop, Body: c0.low, Floor: c0.up}
	// refine: midpoint crossing and width of the fall
	f0 := best.Hz
	hi90, hi10, mid := best.Body-0.1*best.Drop, best.Body-0.9*best.Drop, best.Body-0.5*best.Drop
	var a, b, m float64
	for f := f0 - 1500; f <= f0+2500 && f < nyq-binHz; f += binHz {
		v := sm[int(f/binHz)]
		if a == 0 && v < hi90 && f > f0-1500+binHz {
			a = f
		}
		if m == 0 && v < mid && a != 0 {
			m = f
		}
		if b == 0 && v < hi10 && a != 0 {
			b = f
			break
		}
	}
	if a == 0 || b == 0 || m == 0 {
		best.Found = false
		return best
	}
	best.Hz, best.Width = m, b-a
	best.Sharp = best.Width <= 1200 && best.Drop >= 25
	if best.Width > 3000 {
		best.Found = false
	}
	return best
}

// Guess maps an encoder low-pass (Hz) to a typical origin (rough values of LAME and AAC encoders).
func Guess(hz float64) string {
	switch {
	case hz < 11500:
		return "sehr niedrige Bitrate (unter 96 kbit/s) oder eine Quelle mit 22 kHz Abtastrate"
	case hz < 15200:
		return "MP3/AAC mit etwa 96 bis 112 kbit/s"
	case hz < 16800:
		return "MP3/AAC mit etwa 128 kbit/s"
	case hz < 17800:
		return "MP3/AAC mit etwa 128 bis 160 kbit/s"
	case hz < 19000:
		return "MP3/AAC mit etwa 192 kbit/s"
	case hz < 19900:
		return "MP3/AAC mit etwa 192 bis 256 kbit/s"
	default:
		return "MP3/AAC mit hoher Bitrate (256 bis 320 kbit/s) oder ein Tiefpass der Aufnahme"
	}
}

func khz(hz float64) string { return strings.Replace(fmt.Sprintf("%.1f", hz/1000), ".", ",", 1) }
