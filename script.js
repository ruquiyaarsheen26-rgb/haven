
/*
======================================================
HAVEN — MAIN JAVASCRIPT
Created by Ruquiya Arsheen
Copyright © 2026 Ruquiya Arsheen.
All rights reserved.
======================================================
*/

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];

const read=(key,fallback=[])=>{
  try{
    return JSON.parse(localStorage.getItem('haven-'+key))??fallback;
  }catch{
    return fallback;
  }
};

const write=(key,value)=>{
  try{
    localStorage.setItem('haven-'+key,JSON.stringify(value));
    return true;
  }catch{
    return false;
  }
};

const today=new Date();

$('#today').textContent=today.toLocaleDateString(undefined,{
  weekday:'short',
  month:'short',
  day:'numeric'
});

function toast(message){
  const el=$('#toast');
  el.textContent=message;
  el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2200);
}

function go(view){
  $$('.view').forEach(v=>v.classList.toggle('active',v.id===view));
  $$('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.view===view));

  if(view==='review')renderReview();

  window.scrollTo({top:0,behavior:'smooth'});
}

$$('.nav-btn').forEach(b=>
  b.addEventListener('click',()=>go(b.dataset.view))
);

$$('[data-goto]').forEach(b=>
  b.addEventListener('click',()=>go(b.dataset.goto))
);

let pickedHome='';
let pickedEntry='';

function setupMood(group,onPick){
  $$(group+' .mood-choice').forEach(btn=>
    btn.addEventListener('click',()=>{
      $$(group+' .mood-choice').forEach(x=>x.classList.remove('selected'));

      btn.classList.add('selected');

      onPick({
        mood:btn.dataset.mood,
        emoji:btn.dataset.emoji
      });
    })
  );
}

setupMood('#moodPicker',m=>pickedHome=m);
setupMood('#entryMoodPicker',m=>pickedEntry=m);

const supportive=[
  '“You are allowed to grow at your own pace.”',
  '“Your feelings are visitors. You can listen without letting them define you.”',
  '“Small steps still move you forward.”',
  '“You deserve the same kindness you give your friends.”',
  '“You don’t have to earn rest.”'
];

$('#affirmation').textContent=
  supportive[Math.floor(Math.random()*supportive.length)];

$('#saveMood').addEventListener('click',()=>{
  if(!pickedHome){
    $('#moodResult').textContent='Choose the mood that feels closest first 💛';
    return;
  }

  const logs=read('moods');

  logs.push({
    ...pickedHome,
    date:new Date().toISOString()
  });

  if(!write('moods',logs)){
    toast('Could not save on this device.');
    return;
  }

  $('#moodResult').textContent=
    `${pickedHome.emoji} Check-in saved. Thanks for noticing how you feel.`;

  toast('Mood check-in saved ✨');
  renderReview();
});

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

function renderEntries(){
  const list=$('#entriesList');
  const entries=read('entries');

  list.innerHTML=entries.length
    ?entries.slice().reverse().map((e,i)=>`
      <article class="entry">
        <div class="entry-top">
          <span>
            <span class="entry-title">${escapeHtml(e.title||'A page from my journal')}</span>
            ${e.emoji?' · '+e.emoji:''}
          </span>
          <span>${new Date(e.date).toLocaleDateString()}</span>
        </div>

        <p>${escapeHtml(e.text)}</p>

        <button class="prompt" style="margin-top:9px" data-delete="${entries.length-1-i}">
          Delete this page
        </button>
      </article>
    `).join('')
    :'<div class="empty">No pages saved yet. Whenever you&#39;re ready, your journal is here. 🌷</div>';

  $$('[data-delete]').forEach(b=>
    b.addEventListener('click',()=>{
      if(confirm('Delete this journal page from this device?')){
        const a=read('entries');
        a.splice(+b.dataset.delete,1);
        write('entries',a);
        renderEntries();
        renderReview();
      }
    })
  );
}

$('#saveEntry').addEventListener('click',()=>{
  const text=$('#entryText').value.trim();

  if(!text){
    $('#journalStatus').textContent='Add a few words first—one word is enough.';
    return;
  }

  const entries=read('entries');

  entries.push({
    title:$('#entryTitle').value.trim(),
    text,
    mood:pickedEntry?.mood||'',
    emoji:pickedEntry?.emoji||'',
    date:new Date().toISOString()
  });

  if(!write('entries',entries)){
    $('#journalStatus').textContent='Could not save. Check your browser storage settings.';
    return;
  }

  $('#entryText').value='';
  $('#entryTitle').value='';
  pickedEntry='';

  $$('#entryMoodPicker .mood-choice').forEach(x=>
    x.classList.remove('selected')
  );

  $('#journalStatus').textContent='Saved on this device 💛';

  renderEntries();
  renderReview();

  toast('Your page is saved ✨');
});

$$('.prompt').forEach(b=>{
  if(b.closest('.prompt-list')){
    b.addEventListener('click',()=>{
      if(b.tagName==='BUTTON'){
        const area=$('#entryText');
        area.value+=(area.value?'\n\n':'')+b.textContent.trim()+' ';
        area.focus();
      }
    });
  }
});

const starterTiles=[
  {
    text:'I can take things one step at a time.',
    emoji:'🌱',
    tag:'a gentle reminder'
  },
  {
    text:'Make room for the things that make me feel like me.',
    emoji:'🌈',
    tag:'a little intention'
  },
  {
    text:'Rest is part of the plan.',
    emoji:'☁️',
    tag:'a soft truth'
  }
];

function renderBoard(){
  let tiles=read('tiles',starterTiles);

  $('#board').innerHTML=tiles.length
    ?tiles.map((t,i)=>`
      <article class="tile">
        <button class="remove" aria-label="Remove tile" data-remove="${i}">×</button>
        <span class="tile-emoji">${escapeHtml(t.emoji||'✦')}</span>
        <p>${escapeHtml(t.text)}</p>
        <small>${escapeHtml(t.tag||'a thought to keep')}</small>
      </article>
    `).join('')
    :'<div class="empty" style="grid-column:1/-1">Your board is waiting for a little inspiration ✨</div>';

  $$('[data-remove]').forEach(b=>
    b.addEventListener('click',()=>{
      const a=read('tiles',starterTiles);
      a.splice(+b.dataset.remove,1);
      write('tiles',a);
      renderBoard();
    })
  );
}

function addTile(text,tag='a thought to keep'){
  if(!text.trim())return;

  const tiles=read('tiles',starterTiles);

  tiles.unshift({
    text:text.trim(),
    emoji:['🌷','✨','🌼','🫶','☀️'][Math.floor(Math.random()*5)],
    tag
  });

  if(write('tiles',tiles)){
    renderBoard();
    toast('Added to your mood board ✦');
  }
}

$('#addTile').addEventListener('click',()=>{
  addTile($('#boardInput').value);
  $('#boardInput').value='';
});

$('#boardInput').addEventListener('keydown',e=>{
  if(e.key==='Enter')$('#addTile').click();
});

$$('[data-quick]').forEach(b=>
  b.addEventListener('click',()=>
    addTile(b.dataset.quick,b.textContent.replace('＋','').trim())
  )
);

function renderReview(){
  const now=new Date();
  const start=new Date(now);

  start.setDate(now.getDate()-6);
  start.setHours(0,0,0,0);

  const entries=read('entries').filter(e=>new Date(e.date)>=start);
  const moods=read('moods').filter(e=>new Date(e.date)>=start);

  $('#weekEntries').textContent=entries.length;
  $('#weekCheckins').textContent=moods.length;

  const counts={};

  moods.forEach(x=>{
    counts[x.mood]=(counts[x.mood]||0)+1;
  });

  const top=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];

  $('#topMood').textContent=top
    ?(moods.find(m=>m.mood===top)?.emoji+' '+top)
    :'—';

  const chart=$('#weekChart');
  chart.innerHTML='';

  for(let i=6;i>=0;i--){
    const d=new Date(now);
    d.setDate(now.getDate()-i);

    const key=d.toDateString();

    const day=moods.filter(
      m=>new Date(m.date).toDateString()===key
    );

    const height=day.length
      ?Math.min(95,24+day.length*20)
      :7;

    const wrap=document.createElement('div');
    wrap.className='bar-wrap';

    wrap.innerHTML=`
      <div class="bar"
        style="height:${height}px"
        title="${day.length?day.map(m=>m.mood).join(', '):'No check-in'}">
      </div>
      <span class="bar-label">
        ${d.toLocaleDateString(undefined,{weekday:'short'})}
      </span>
    `;

    chart.appendChild(wrap);
  }

  $('#reviewText').textContent=moods.length
    ?`You checked in ${moods.length} time${moods.length===1?'':'s'} this week${top?`, and “${top}” showed up most`:''}. Did anything feel lighter, stay the same, or need more support? Whatever your answer, it counts.`
    :'Your week is yours to define. Check in a few times and your reflections will show up here.';
}

$$('.support-prompts button').forEach(b=>
  b.addEventListener('click',()=>{
    $('#supportMessage').innerHTML=
      '<p>'+escapeHtml(b.dataset.support)+'</p>';
  })
);

$('#supportSend').addEventListener('click',()=>{
  const text=$('#supportInput').value.trim();

  if(!text){
    $('#supportMessage').innerHTML=
      '<p>Take your time. You can choose a prompt above, write in your journal, or just pause and breathe. 💛</p>';
    return;
  }

  $('#supportMessage').innerHTML=
    '<p>Thank you for trusting this space with that. It sounds important, and your feelings deserve care. What is one small next step that feels possible—taking a breath, writing down what you need, or telling someone you trust? You do not have to handle this by yourself. 💛</p>';

  $('#supportInput').value='';
});

renderEntries();
renderBoard();
renderReview();

/*
======================================================
HAVEN — PWA REGISTRATION
Created by Ruquiya Arsheen
======================================================
*/

if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./service-worker.js')
      .catch(error=>{
        console.error('Haven service worker registration failed:',error);
      });
  });
}
