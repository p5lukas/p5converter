package lossless

import (
	"math"
	"math/cmplx"
)

// fftPlan is a radix-2 FFT of fixed size with precomputed window and twiddles.
type fftPlan struct {
	n    int
	tw   []complex128
	rev  []int
	win  []float64
	wsum float64
}

func newPlan(n int) *fftPlan {
	p := &fftPlan{n: n, tw: make([]complex128, n/2), rev: make([]int, n), win: make([]float64, n)}
	for i := range p.tw {
		p.tw[i] = cmplx.Rect(1, -2*math.Pi*float64(i)/float64(n))
	}
	bits := 0
	for 1<<bits < n {
		bits++
	}
	for i := 0; i < n; i++ {
		r := 0
		for b := 0; b < bits; b++ {
			if i&(1<<b) != 0 {
				r |= 1 << (bits - 1 - b)
			}
		}
		p.rev[i] = r
	}
	for i := range p.win {
		p.win[i] = 0.5 - 0.5*math.Cos(2*math.Pi*float64(i)/float64(n))
		p.wsum += p.win[i]
	}
	return p
}

// power returns the power spectrum (amplitude², full scale sine = 1) of the first n/2 bins of the windowed real signal.
func (p *fftPlan) power(x []float64, out []float64) {
	buf := make([]complex128, p.n)
	for i := 0; i < p.n; i++ {
		v := 0.0
		if i < len(x) {
			v = x[i]
		}
		buf[p.rev[i]] = complex(v*p.win[i], 0)
	}
	for size := 2; size <= p.n; size <<= 1 {
		half, step := size/2, p.n/size
		for s := 0; s < p.n; s += size {
			for k := 0; k < half; k++ {
				t := p.tw[k*step] * buf[s+k+half]
				buf[s+k+half] = buf[s+k] - t
				buf[s+k] += t
			}
		}
	}
	scale := 2 / p.wsum
	for i := 0; i < p.n/2; i++ {
		a := cmplx.Abs(buf[i]) * scale
		out[i] = a * a
	}
}
