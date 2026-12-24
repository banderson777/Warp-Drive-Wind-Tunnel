#!/usr/bin/env python3
"""Receive-only bridge for the Gravitational Research Platform's AFS bench.
Requires Python 3.10+, NumPy, and SoapySDR with the appropriate RX driver.
No radio is accessed in --demo mode. No transmitting functions are used.
"""
import argparse, json, secrets, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import numpy as np

ORIGIN = "https://gravitational-research-platform.ben-anderson534104.chatgpt.site"
HOST = "127.0.0.1"
PORT = 48673

def capture(args, duration, write):
    """One contiguous acquisition. Reject overruns and discontinuous timestamps."""
    if args.demo:
        n = round(args.rate * duration)
        rng = np.random.default_rng(1701)
        for j in range(0, n, 65536):
            i = np.arange(j, min(j + 65536, n))
            wave = .3*np.exp(2j*np.pi*i*125000/args.rate)
            wave += .01*(rng.normal(size=len(i)) + 1j*rng.normal(size=len(i)))
            write(wave.astype('<c8').tobytes())
        return args.rate, args.frequency, 'demo', n, None
    import SoapySDR as S
    direction, ch = S.SOAPY_SDR_RX, args.channel
    params = dict(part.strip().split("=",1) for part in args.device.split(","))
    dev = S.Device(params)
    dev.setSampleRate(direction, ch, args.rate)
    dev.setFrequency(direction, ch, args.frequency)
    if args.gain is not None:
        dev.setGain(direction, ch, args.gain)
    rate, freq = dev.getSampleRate(direction, ch), dev.getFrequency(direction, ch)
    if not (1e6 <= rate <= 80e6 and abs(freq-2492028000) <= rate/2):
        raise RuntimeError("Radio readback outside supported rate or tuning range")
    n = round(duration*rate)
    stream = dev.setupStream(direction, S.SOAPY_SDR_CF32, [ch])
    started = False
    first = None
    try:
        buf = np.empty(65536, np.complex64)
        if dev.activateStream(stream) != 0:
            raise RuntimeError("Cannot activate RX")
        started = True
        offset = 0
        while offset < n:
            count = min(len(buf), n-offset)
            r = dev.readStream(stream, [buf], count, timeoutUs=2000000)
            if not 0 < r.ret <= count:
                raise RuntimeError("RX error or overflow (code %s). Check rate, device and link." % r.ret)
            if r.flags & S.SOAPY_SDR_HAS_TIME:
                if first is None:
                    first = int(r.timeNs) - round(offset*1e9/rate)
                if abs(int(r.timeNs)-first-offset*1e9/rate) > max(2e9/rate, 2):
                    raise RuntimeError("Non-contiguous hardware timestamps")
            write(buf[:r.ret].astype('<c8',copy=False).tobytes())
            offset += r.ret
    finally:
        try:
            if started:
                dev.deactivateStream(stream)
        finally:
            dev.closeStream(stream)
    return rate, freq, 'radio', n, first

def record(args):
    path = Path(args.record)
    data = Path(str(path)+'.sigmf-data')
    meta = Path(str(path)+'.sigmf-meta')
    if data.exists() or meta.exists():
        raise FileExistsError("Select a new recording prefix")
    with data.open('xb') as f:
        rate, freq, source, n, first = capture(args,args.seconds,f.write)
    doc = {"global":{"core:datatype":"cf32_le","core:sample_rate":rate,"core:version":"1.2.0",
                     "core:description":"AFS receiver "+source+" capture"},
           "captures":[{"core:sample_start":0,"core:frequency":freq}],"annotations":[]}
    with meta.open('x') as f:
        json.dump(doc,f,indent=2)
    print(n,"complex samples recorded in",data,"and",meta,"· first hardware time (ns)",first)

def serve(args):
    token = secrets.token_urlsafe(24)
    lock = threading.Lock()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*a):
            pass
        def allowed(self):
            return (self.headers.get('Host') == f'{HOST}:{PORT}' and
                    self.headers.get('Origin') == args.origin and self.path == '/capture')
        def reply(self,status,data=b'',info=None):
            self.send_response(status)
            self.send_header('Access-Control-Allow-Origin',args.origin)
            self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','Authorization, Content-Type')
            self.send_header('Access-Control-Allow-Private-Network','true')
            self.send_header('Access-Control-Expose-Headers','X-AFS-Info')
            self.send_header('Cache-Control','no-store')
            if info:
                self.send_header('X-AFS-Info',json.dumps(info))
            self.send_header('Content-Type','application/octet-stream' if info else 'text/plain')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            if data:
                self.wfile.write(data)
        def do_OPTIONS(self):
            self.reply(204 if self.allowed() else 403)
        def do_POST(self):
            if not self.allowed() or not secrets.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+token).encode()):
                return self.reply(403,b'Incorrect pairing key or origin.')
            if not lock.acquire(blocking=False):
                return self.reply(409,b'Radio is busy.')
            try:
                self.connection.settimeout(5)
                length=int(self.headers.get('Content-Length','0'))
                if not 1<=length<=64:
                    return self.reply(400,b'Invalid request.')
                ms=int(self.rfile.read(length))
                if not 2<=ms<=100:
                    return self.reply(400,b'Capture must be 2 to 100 ms.')
                raw=bytearray()
                rate,freq,source,n,first=capture(args,ms/1000,raw.extend)
                self.reply(200,raw,dict(rate=rate,center=freq,source=source,samples=n,timeNs=str(first) if first is not None else None))
            except Exception as e:
                print("RX failed:",e,file=sys.stderr)
                self.reply(503,b'Capture failed. Check the bridge console for driver, rate or overflow errors.')
            finally:
                lock.release()
    with ThreadingHTTPServer((HOST,PORT),Handler) as http:
        print("Receive-only AFS bridge on loopback for",args.origin)
        print("Source:",'SYNTHETIC TONE' if args.demo else 'SoapySDR RX')
        print("Pairing key:",token,flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass

def main():
    p=argparse.ArgumentParser(description=__doc__)
    group=p.add_mutually_exclusive_group(required=True)
    group.add_argument('--device',help="SoapySDR device string, e.g. driver=uhd")
    group.add_argument('--demo',action='store_true',help="Software-only test tone. Does not open an SDR.")
    p.add_argument('--rate',type=float,default=20460000)
    p.add_argument('--frequency',type=float,default=2492028000)
    p.add_argument('--channel',type=int,default=0)
    p.add_argument('--gain',type=float)
    p.add_argument('--record',help='Save SigMF instead of starting bridge. Supply file prefix.')
    p.add_argument('--seconds',type=float,default=13)
    p.add_argument('--origin',choices=[ORIGIN,'http://127.0.0.1:48261'],default=ORIGIN)
    args=p.parse_args()
    if not 1e6<=args.rate<=80e6 or not abs(args.frequency-2492028000)<=args.rate/2 or not .002<=args.seconds<=120:
        p.error('Use 1–80 MS/s, tune to include AFS, and record 0.002–120 seconds.')
    if args.record:
        record(args)
    else:
        serve(args)

if __name__=='__main__':
    main()
