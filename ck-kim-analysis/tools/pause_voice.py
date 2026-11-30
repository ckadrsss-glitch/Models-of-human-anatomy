import subprocess,re,sys
f,out=sys.argv[1],sys.argv[2]
dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
log=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','silencedetect=n=-40dB:d=0.18','-f','null','-'],capture_output=True,text=True).stderr
st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
sil=list(zip(st,en))
# leading/trailing edges via -50 dB onset search
segs=[]; cur=0.0
lead=0.0
log2=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','silencedetect=n=-50dB:d=0.05','-f','null','-'],capture_output=True,text=True).stderr
s2=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log2)]; e2=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log2)]
if s2 and s2[0]<0.01 and e2: cur=max(0,e2[0]-0.04)
end=dur
if s2 and (not e2 or s2[-1]>e2[-1]): end=min(dur,s2[-1]+0.12)
for s,e in sil:
    if s<cur+0.05 or e>end-0.05: continue
    L=e-s; keep=0.32 if L>=0.33 else min(L,0.2)
    segs.append((cur,s+keep/2)); cur=e-keep/2
segs.append((cur,end))
fc=''.join(f'[0:a]atrim={a:.4f}:{b:.4f},asetpts=PTS-STARTPTS[s{i}];' for i,(a,b) in enumerate(segs))+''.join(f'[s{i}]' for i in range(len(segs)))+f'concat=n={len(segs)}:v=0:a=1[o]'
subprocess.check_call(['ffmpeg','-v','error','-y','-i',f,'-filter_complex',fc,'-map','[o]','-ar','44100','-c:a','libmp3lame','-b:a','192k',out])
import json; json.dump(segs, open(out+".segs.json","w"))
print(out, round(sum(b-a for a,b in segs),3), 'from', round(dur,3), 'pauses', [round(e-s,2) for s,e in sil])
