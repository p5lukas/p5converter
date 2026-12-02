package lossless

import (
	"encoding/binary"
	"errors"
	"io"
	"os"
)

// StreamInfo is the FLAC STREAMINFO block.
type StreamInfo struct {
	SampleRate int
	Channels   int
	BitDepth   int
	Total      int64    // samples per channel (0 = unknown)
	MD5        [16]byte // of the decoded PCM; all zero = not stored
	HasMD5     bool
}

// ReadStreamInfo reads the STREAMINFO block of a native FLAC file (an ID3v2 tag in front is skipped).
func ReadStreamInfo(path string) (StreamInfo, error) {
	var si StreamInfo
	f, err := os.Open(path)
	if err != nil {
		return si, err
	}
	defer f.Close()
	head := make([]byte, 10)
	if _, err := io.ReadFull(f, head); err != nil {
		return si, errors.New("Datei zu kurz")
	}
	off := int64(0)
	if string(head[:3]) == "ID3" {
		size := int64(head[6]&0x7f)<<21 | int64(head[7]&0x7f)<<14 | int64(head[8]&0x7f)<<7 | int64(head[9]&0x7f)
		off = 10 + size
	}
	if _, err := f.Seek(off, io.SeekStart); err != nil {
		return si, err
	}
	buf := make([]byte, 4+4+34)
	if _, err := io.ReadFull(f, buf); err != nil {
		return si, errors.New("Datei zu kurz")
	}
	if string(buf[:4]) != "fLaC" {
		return si, errors.New("keine FLAC-Kennung (fLaC)")
	}
	if buf[4]&0x7f != 0 || binary.BigEndian.Uint32([]byte{0, buf[5], buf[6], buf[7]}) != 34 {
		return si, errors.New("STREAMINFO fehlt")
	}
	b := buf[8:]
	si.SampleRate = int(b[10])<<12 | int(b[11])<<4 | int(b[12])>>4
	si.Channels = int(b[12]>>1&7) + 1
	si.BitDepth = (int(b[12]&1)<<4 | int(b[13]>>4)) + 1
	si.Total = int64(b[13]&0x0f)<<32 | int64(binary.BigEndian.Uint32(b[14:18]))
	copy(si.MD5[:], b[18:34])
	for _, x := range si.MD5 {
		if x != 0 {
			si.HasMD5 = true
		}
	}
	return si, nil
}
