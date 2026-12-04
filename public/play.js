const socket=io(); const $=id=>document.getElementById(id); let joined=false,answered=false,lastCorrect=null,previousStatus=null,previousQuestion=-1; 
let playerId=null, selectedAvatar=0; const custom={hat:0,glasses:0,mustache:0};
const clientKey=localStorage.getItem("broddsterClient")||Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");localStorage.setItem("broddsterClient",clientKey);
$("avatarPicker").innerHTML=avatarNames.map((n,i)=>`<button type="button" class="avatar-option" aria-label="${n}" data-avatar="${i}" aria-pressed="${i===0}">${avatarImg(i)}</button>`).join("");
$("avatarPicker").onclick=e=>{const b=e.target.closest("[data-avatar]");if(!b)return;selectedAvatar=Number(b.dataset.avatar);for(const x of $("avatarPicker").children)x.setAttribute("aria-pressed",String(x===b));updatePreview();};
function updatePreview(){$("avatarPreview").innerHTML=avatarImg(selectedAvatar,custom);}
$("accessoryPicker").innerHTML=Object.entries(accessoryOptions).map(([k,opts])=>`<div class="accessory-group"><strong>${k}</strong><div class="accessory-options" role="group" aria-label="${k}">${opts.map((v,i)=>`<button type="button" class="accessory-choice" data-accessory="${k}" data-value="${i}" aria-pressed="${i===0}" title="${v}">${accessoryIcon(k,i)}<small>${v}</small></button>`).join('')}</div></div>`).join('');
$("accessoryPicker").onclick=e=>{const b=e.target.closest('[data-accessory]');if(!b)return;const k=b.dataset.accessory;custom[k]=Number(b.dataset.value);for(const x of b.parentElement.children)x.setAttribute('aria-pressed',String(x===b));updatePreview();};updatePreview();
function reaction(file,text){const box=$("reaction");if(!box)return; $("reactionImg").src="/assets/"+file; $("reactionText").textContent=text;box.classList.remove("hidden");}
function clearReaction(){ $("reaction")?.classList.add("hidden"); }
$("join").onclick=()=>{
 const pin=$("pinInput").value.trim(),name=$("nameInput").value.trim();
 if(!/^\d{6}$/.test(pin)){$("joinMsg").textContent="Enter the six-digit PIN.";return;}
 socket.emit("player:join",{pin,name,avatar:selectedAvatar,custom,clientKey},r=>{if(!r.ok){$("joinMsg").textContent=r.error;return;}joined=true;playerId=r.playerId;window.BroddsterAudio?.play("join");$("joinCard").classList.add("hidden");$("playCard").classList.remove("hidden");$("feedback").textContent="You're in! Wait for the host.";});
};
socket.on("state",s=>{
 if(!joined||!s.exists)return;
 if(s.status==="finished"&&previousStatus!=="finished")window.BroddsterAudio?.play("finish"); previousStatus=s.status;
 rankings($("playerScores"),s,{me:playerId}); podium($("finalPodium"),s,playerId); $("rankTitle").textContent=s.status==='finished'?'Final scores':'Leaderboard';
 const mine=s.players.find(p=>p.id===playerId); $("playerScore").textContent=`${mine?mine.score:0} points`;

 if(s.status==="lobby"){reaction("broddster-face.webp","Getting the chaos ready…");$("round").textContent="Waiting room";$("question").textContent="You're in!";$("choices").innerHTML="";$("feedback").textContent="The host will start soon.";}
 if(s.status==="question"){
  const q=s.question;$("round").textContent=`Question ${s.questionIndex+1} of ${s.total}`;$("question").textContent=q.text;
  const player=s.players.find(p=>p.id===playerId); answered=!!player?.answered;
  $("choices").innerHTML=q.answers.map((a,i)=>`<button class="answer" data-choice="${i}" ${answered?"disabled":""}>${String.fromCharCode(65+i)}. ${esc(a)}</button>`).join("");
  [...$("choices").querySelectorAll("button")].forEach(b=>b.onclick=()=>{
   socket.emit("player:answer",{choice:Number(b.dataset.choice)},r=>{if(r.ok){answered=true;window.BroddsterAudio?.play("lock");reaction("locked-in.webp","LOCKED IN. Waiting for the reveal.");$("feedback").textContent="Answer locked in!";[...$("choices").children].forEach(x=>x.disabled=true);}else $("feedback").textContent=r.error;});
  });
  $("feedback").textContent=answered?"Answer submitted — wait for the reveal.":"Choose your answer before time runs out.";
  if(s.revealed){
   [...$("choices").children].forEach((b,i)=>{b.disabled=true;if(i===q.correct)b.classList.add("correct");});
   const player=s.players.find(p=>p.id===playerId);
   if(player && player.answer===q.correct){reaction("laying.webp","YOU GOT IT. ABSOLUTE LEGEND.");window.BroddsterAudio?.play("correct");}
   else {reaction("nooo.webp","NOOOOO. YOU FAILED.");window.BroddsterAudio?.play("wrong");}
   $("feedback").textContent=`Correct answer: ${q.answers[q.correct]}`;
 }
 }
 $("playCard").classList.toggle("finished",s.status==="finished"); if(s.status==="finished"){reaction("laying.webp","THE GAME IS OVER!");$("round").textContent="Final results";$("question").textContent="Game over!";$("choices").innerHTML="";$("feedback").textContent="Thanks for playing Broddster Trivia!";}
});
socket.on("reveal",r=>{lastCorrect=r.correct;});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function leaveGame(message){joined=false;playerId=null;previousStatus=null;$("playCard").classList.add("hidden");$("joinCard").classList.remove("hidden");$("joinMsg").textContent=message;$("finalPodium").dataset.signature='';}
socket.on('player:kicked',()=>leaveGame('The host removed you from this game.'));
socket.on('room:closed',()=>{if(joined)leaveGame('The host started a new room. Enter the new PIN.');});
socket.on('disconnect',()=>{if(joined)leaveGame('Connection lost. Rejoin when the lobby is open.');});
