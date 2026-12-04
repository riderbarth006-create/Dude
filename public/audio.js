(() => {
  const state = { music:false, sfx:true, musicVolume:0.22, sfxVolume:0.65, ctx:null, master:null, musicTimer:null, step:0 };
  const $ = id => document.getElementById(id);
  function init() {
    if (!state.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      state.ctx = new Ctx();
      state.master = state.ctx.createGain();
      state.master.gain.value = 0.85;
      state.master.connect(state.ctx.destination);
    }
    if (state.ctx.state === "suspended") state.ctx.resume();
    return true;
  }
  function tone(freq, duration=0.15, type="sine", volume=0.25, when=0) {
    if (!init()) return;
    const t = state.ctx.currentTime + when;
    const osc = state.ctx.createOscillator(), gain = state.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * state.sfxVolume), t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain); gain.connect(state.master);
    osc.start(t); osc.stop(t + duration + 0.03);
  }
  function play(name) {
    if (!state.sfx || !state.sfxVolume || !init()) return;
    const patterns = {
      join: [[660,.09,"square",.16,0],[880,.13,"square",.15,.1]],
      lock: [[520,.08,"triangle",.18,0],[780,.12,"triangle",.2,.09]],
      correct: [[523,.13,"triangle",.2,0],[659,.13,"triangle",.2,.12],[784,.2,"triangle",.22,.24],[1047,.28,"triangle",.2,.4]],
      wrong: [[220,.18,"sawtooth",.16,0],[165,.28,"sawtooth",.14,.18]],
      reveal: [[440,.1,"sine",.15,0],[660,.12,"sine",.18,.12]],
      tick: [[880,.045,"square",.1,0]],
      buzzer: [[180,.45,"sawtooth",.2,0]],
      finish: [[392,.32,"triangle",.18,0],[523,.32,"triangle",.19,.32],[659,.32,"triangle",.2,.65],[784,.85,"triangle",.23,1.05],[1047,1.15,"triangle",.23,1.05],[523,1.15,"triangle",.15,1.05],[330,1.15,"sine",.18,1.05],[262,1.25,"sine",.22,1.05],[1568,.65,"sine",.08,1.25]]
    };
    (patterns[name] || []).forEach(a => tone(...a));
  }
  function musicOn() {
    if (!init() || state.music) return;
    state.music = true;
    // Original mellow instrumental loop, 82 BPM, independent of SFX volume.
    const chords = [[48,55,59,62,64],[45,52,55,59,60],[41,48,52,55,57],[43,50,53,57,62]];
    const hz = n => 440 * Math.pow(2,(n-69)/12);
    const beat = 60/82;
    state.step = 0;
    function note(n,t,d,v,type="sine") {
      if (!state.musicVolume) return;
      const o=state.ctx.createOscillator(), g=state.ctx.createGain();
      o.type=type; o.frequency.value=hz(n);
      g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(v*state.musicVolume,t+.025);
      g.gain.exponentialRampToValueAtTime(.0001,t+d);
      o.connect(g);g.connect(state.master);o.start(t);o.stop(t+d+.01);
    }
    function drum(t,kind) {
      if (!state.musicVolume) return;
      const c=state.ctx,g=c.createGain();g.connect(state.master);
      if(kind==="kick") {const o=c.createOscillator();o.frequency.setValueAtTime(115,t);o.frequency.exponentialRampToValueAtTime(43,t+.13);g.gain.setValueAtTime(.28*state.musicVolume,t);g.gain.exponentialRampToValueAtTime(.0001,t+.23);o.connect(g);o.start(t);o.stop(t+.24);return;}
      const d=kind==="hat"?.055:.16, buf=c.createBuffer(1,Math.ceil(c.sampleRate*d),c.sampleRate), data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const src=c.createBufferSource(),f=c.createBiquadFilter();src.buffer=buf;f.type="highpass";f.frequency.value=kind==="hat"?6500:1100;
      g.gain.setValueAtTime((kind==="hat"?.045:.12)*state.musicVolume,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);src.connect(f);f.connect(g);src.start(t);
    }
    const playStep=()=>{
      if(!state.music)return;
      const i=state.step++, k=i%8, chord=chords[Math.floor(i/8)%4],t=state.ctx.currentTime+.025;
      if(k===0||k===5){chord.slice(1).forEach((n,j)=>note(n,t+j*.012,beat*2.3,.065,"triangle"));note(chord[0]-12,t,beat*1.6,.19);}
      if(k===0||k===4||k===5)drum(t,"kick");if(k===2||k===6)drum(t,"snare");drum(t+(k%2?.035:0),"hat");
      if(k===3||k===7)note(chord[3]+12,t,beat*.8,.035);
    };
    playStep();state.musicTimer=setInterval(playStep,beat*500);
    updateButtons();
  }
  function musicOff() {
    state.music = false;
    if (state.musicTimer) clearInterval(state.musicTimer);
    state.musicTimer = null; updateButtons();
  }
  function updateButtons() {
    const m=$("musicToggle"), s=$("sfxToggle");
    if (m) { m.textContent = state.music ? "♫ Music: On" : "♫ Music: Off"; m.setAttribute("aria-pressed",String(state.music)); }
    if (s) { s.textContent = state.sfx ? "♪ Sounds: On" : "× Sounds: Off"; s.setAttribute("aria-pressed",String(state.sfx)); }
  }
  window.BroddsterAudio = { play, musicOn, musicOff, toggleMusic:()=>state.music?musicOff():musicOn() };
  document.addEventListener("DOMContentLoaded", () => {
    $("musicToggle")?.addEventListener("click",()=>{init();state.music?musicOff():musicOn();});
    $("sfxToggle")?.addEventListener("click",()=>{state.sfx=!state.sfx;updateButtons();});
    $("musicVolume")?.addEventListener("input",e=>{state.musicVolume=Number(e.target.value)/100;});
    $("sfxVolume")?.addEventListener("input",e=>{state.sfxVolume=Number(e.target.value)/100;});
    updateButtons();
    // Browsers require a user gesture before audio can begin.
    document.addEventListener("pointerdown",()=>{init();},{once:true});
  });
})();