const $ = (s) => document.querySelector(s);
const STORAGE_KEY = 'olive-bar-inventory-v1';

const defaultInventory = [
  { id:'vodka', name:'Vodka', amount:22, unit:'oz', threshold:8 },
  { id:'gin', name:'Gin', amount:18, unit:'oz', threshold:8 },
  { id:'rum', name:'White rum', amount:20, unit:'oz', threshold:8 },
  { id:'tequila', name:'Tequila', amount:14, unit:'oz', threshold:7 },
  { id:'bourbon', name:'Bourbon', amount:17, unit:'oz', threshold:8 },
  { id:'vermouth-sweet', name:'Sweet vermouth', amount:10, unit:'oz', threshold:4 },
  { id:'vermouth-dry', name:'Dry vermouth', amount:8, unit:'oz', threshold:4 },
  { id:'triple-sec', name:'Orange liqueur', amount:9, unit:'oz', threshold:4 },
  { id:'lime', name:'Lime juice', amount:12, unit:'oz', threshold:5 },
  { id:'lemon', name:'Lemon juice', amount:11, unit:'oz', threshold:5 },
  { id:'simple', name:'Simple syrup', amount:16, unit:'oz', threshold:5 },
  { id:'soda', name:'Soda water', amount:48, unit:'oz', threshold:16 },
  { id:'tonic', name:'Tonic water', amount:36, unit:'oz', threshold:16 },
  { id:'cola', name:'Cola', amount:48, unit:'oz', threshold:16 },
  { id:'ginger-beer', name:'Ginger beer', amount:36, unit:'oz', threshold:16 },
  { id:'mint', name:'Mint leaves', amount:24, unit:'leaves', threshold:8 },
  { id:'bitters', name:'Aromatic bitters', amount:50, unit:'dashes', threshold:12 },
  { id:'orange', name:'Orange', amount:4, unit:'each', threshold:2 }
];

const recipes = [
  { id:'gimlet', name:'Classic Gimlet', description:'Bright, sharp, and clean.', tags:['refreshing','strong'], ingredients:[['gin',2],['lime',.75],['simple',.5]], steps:['Fill a shaker with ice.','Add gin, lime juice, and simple syrup.','Shake hard for about 12 seconds.','Strain into a chilled coupe or rocks glass.'] },
  { id:'margarita', name:'Margarita', description:'Citrus-forward with a crisp tequila backbone.', tags:['refreshing','strong'], ingredients:[['tequila',2],['triple-sec',1],['lime',1]], steps:['Optional: salt half the rim of the glass.','Add all ingredients to a shaker with ice.','Shake until the tin feels cold.','Strain over fresh ice.'] },
  { id:'mojito', name:'Mojito', description:'Cool mint, lime, rum, and bubbles.', tags:['refreshing','sweet'], ingredients:[['rum',2],['lime',.75],['simple',.5],['mint',8],['soda',3]], steps:['Gently press mint with lime and syrup in the glass.','Add rum and fill with crushed ice.','Top with soda water.','Lift the mint from the bottom with a bar spoon and garnish.'] },
  { id:'old-fashioned', name:'Old Fashioned', description:'A slow, spirit-forward classic.', tags:['strong','spirit-forward'], ingredients:[['bourbon',2],['simple',.25],['bitters',3],['orange',.1]], steps:['Add bourbon, syrup, and bitters to a mixing glass with ice.','Stir for 20 seconds.','Strain over one large cube.','Express an orange peel over the drink and drop it in.'] },
  { id:'martini', name:'Dry Martini', description:'Cold, elegant, and unapologetically spirit-forward.', tags:['strong','spirit-forward'], ingredients:[['gin',2.5],['vermouth-dry',.5]], steps:['Add gin and dry vermouth to a mixing glass with ice.','Stir until very cold.','Strain into a chilled martini glass.','Garnish with a lemon twist or olive.'] },
  { id:'moscow-mule', name:'Moscow Mule', description:'Spicy ginger and lime over vodka.', tags:['refreshing'], ingredients:[['vodka',2],['lime',.5],['ginger-beer',4]], steps:['Fill a mug or highball with ice.','Add vodka and lime juice.','Top with ginger beer.','Stir briefly and garnish with lime.'] },
  { id:'rum-cola', name:'Cuba Libre', description:'Simple, lively, and dependable.', tags:['sweet'], ingredients:[['rum',2],['cola',4],['lime',.5]], steps:['Fill a highball with ice.','Add rum and lime juice.','Top with cola.','Stir once from the bottom.'] },
  { id:'gin-tonic', name:'Gin & Tonic', description:'Crisp, botanical, and effortless.', tags:['refreshing'], ingredients:[['gin',2],['tonic',4],['lime',.25]], steps:['Fill a tall glass completely with ice.','Add gin.','Pour tonic gently down a spoon to preserve bubbles.','Add a squeeze of lime and stir once.'] },
  { id:'whiskey-sour', name:'Whiskey Sour', description:'Balanced whiskey, lemon, and sweetness.', tags:['sweet','refreshing'], ingredients:[['bourbon',2],['lemon',.75],['simple',.75]], steps:['Add everything to a shaker with ice.','Shake hard for 12 seconds.','Strain over fresh ice or serve up.','Garnish with orange if available.'] },
  { id:'lime-spritz', name:'Lime Mint Spritz', description:'A bright zero-proof cooler.', tags:['refreshing','zero-proof'], ingredients:[['lime',1],['simple',.5],['mint',6],['soda',5]], steps:['Gently press mint with lime and syrup.','Fill the glass with ice.','Top with soda water.','Stir and garnish with mint.'] }
];

let inventory = loadInventory();
let activeRecipe = null;
let stream = null;
let presenceTimer = null;
let lastFrame = null;
let greeted = false;
let recognition = null;

function loadInventory() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(defaultInventory); }
  catch { return structuredClone(defaultInventory); }
}
function saveInventory() { localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory)); }
function item(id) { return inventory.find(x => x.id === id); }
function ingredientName(id) { return item(id)?.name || id; }
function canMake(recipe) { return recipe.ingredients.every(([id, amount]) => (item(id)?.amount || 0) >= amount); }
function missingFor(recipe) { return recipe.ingredients.filter(([id, amount]) => (item(id)?.amount || 0) < amount); }

function addMessage(text, who='ai') {
  const el = document.createElement('div');
  el.className = `bubble ${who}`;
  el.textContent = text;
  $('#chatLog').appendChild(el);
  $('#chatLog').scrollTop = $('#chatLog').scrollHeight;
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = .96;
  utterance.pitch = 1;
  speechSynthesis.speak(utterance);
  $('#stopVoiceBtn').disabled = false;
  utterance.onend = () => $('#stopVoiceBtn').disabled = true;
}

function setBartenderLine(text, say=false) {
  $('#bartenderLine').textContent = text;
  if (say) speak(text);
}

function rankRecipes(query='') {
  const q = query.toLowerCase();
  return recipes.map(recipe => {
    let score = canMake(recipe) ? 50 : 0;
    recipe.tags.forEach(tag => { if (q.includes(tag) || (q.includes('non alcoholic') && tag === 'zero-proof')) score += 30; });
    recipe.ingredients.forEach(([id]) => {
      const name = ingredientName(id).toLowerCase();
      if (q.includes(name) || q.includes(id)) score += 25;
    });
    if (q.includes(recipe.name.toLowerCase())) score += 100;
    if (q.includes('surprise')) score += Math.random() * 25;
    return { recipe, score };
  }).sort((a,b) => b.score-a.score);
}

function respondTo(text) {
  const q = text.trim().toLowerCase();
  if (!q) return;
  addMessage(text, 'user');
  let reply;

  if (/inventory|low|reorder|running out/.test(q)) {
    const low = inventory.filter(x => x.amount <= x.threshold);
    reply = low.length ? `You should reorder ${low.map(x => x.name).join(', ')}.` : 'Inventory looks healthy. Nothing is currently below its reorder point.';
  } else if (/what can i make|suggest|recommend|surprise|refreshing|strong|sweet|non alcoholic|zero proof|with /.test(q)) {
    const ranked = rankRecipes(q).filter(x => canMake(x.recipe));
    const picks = ranked.slice(0,3).map(x => x.recipe);
    if (picks.length) {
      reply = `My best match is ${picks[0].name}. ${picks[0].description} You can also make ${picks.slice(1).map(x=>x.name).join(' or ') || 'several other classics'}. Tap a recipe and I’ll guide you step by step.`;
      renderDrinks(picks.map(x=>x.id));
    } else reply = 'Your current stock does not fully match that request. Check the recipe cards to see what is missing.';
  } else if (/hello|hi|hey/.test(q)) {
    reply = 'Hello. Tell me what kind of mood you are in, or name an ingredient you want to use.';
  } else {
    const ranked = rankRecipes(q);
    const best = ranked[0]?.recipe;
    reply = best && canMake(best) ? `Based on that, I would make a ${best.name}. ${best.description}` : 'Tell me whether you want something refreshing, strong, sweet, spirit-forward, or alcohol-free.';
  }
  addMessage(reply, 'ai');
  setBartenderLine(reply, true);
}

function renderDrinks(priorityIds=[]) {
  const filter = $('#moodFilter').value;
  let list = recipes.filter(r => filter === 'all' || r.tags.includes(filter));
  list.sort((a,b) => {
    const pa = priorityIds.indexOf(a.id), pb = priorityIds.indexOf(b.id);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
    return Number(canMake(b)) - Number(canMake(a));
  });
  $('#drinkGrid').innerHTML = '';
  list.forEach(recipe => {
    const missing = missingFor(recipe);
    const card = document.createElement('button');
    card.className = 'drink-card';
    card.innerHTML = `
      <div class="match">${missing.length ? `Missing ${missing.map(([id])=>ingredientName(id)).join(', ')}` : '✓ Ready to make'}</div>
      <h4>${recipe.name}</h4>
      <p>${recipe.description}</p>
      <div class="tags">${recipe.tags.map(t=>`<span class="tag">${t}</span>`).join('')}</div>`;
    card.addEventListener('click', () => openRecipe(recipe));
    $('#drinkGrid').appendChild(card);
  });
}

function renderInventory() {
  $('#inventoryBody').innerHTML = '';
  inventory.forEach(inv => {
    const ratio = inv.threshold ? inv.amount / inv.threshold : 99;
    const state = inv.amount <= 0 ? ['out','Out'] : ratio <= 1 ? ['low','Low'] : ['good','Good'];
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${inv.name}</strong></td>
      <td><input type="number" min="0" step="0.25" value="${inv.amount}" data-id="${inv.id}" data-field="amount"></td>
      <td>${inv.unit}</td>
      <td><input type="number" min="0" step="0.25" value="${inv.threshold}" data-id="${inv.id}" data-field="threshold"></td>
      <td><span class="stock-status ${state[0]}">${state[1]}</span></td>
      <td><button class="ghost small delete-item" data-id="${inv.id}">Remove</button></td>`;
    $('#inventoryBody').appendChild(tr);
  });
  document.querySelectorAll('#inventoryBody input').forEach(input => input.addEventListener('change', e => {
    const inv = item(e.target.dataset.id);
    inv[e.target.dataset.field] = Math.max(0, Number(e.target.value) || 0);
    saveInventory(); renderAll();
  }));
  document.querySelectorAll('.delete-item').forEach(btn => btn.addEventListener('click', () => {
    inventory = inventory.filter(x => x.id !== btn.dataset.id);
    saveInventory(); renderAll();
  }));
  const low = inventory.filter(x => x.amount <= x.threshold);
  const banner = $('#reorderBanner');
  banner.classList.toggle('visible', low.length > 0);
  banner.textContent = low.length ? `Reorder alert: ${low.map(x => `${x.name} (${x.amount} ${x.unit})`).join(' • ')}` : '';
}

function renderAll() { renderInventory(); renderDrinks(); }

function openRecipe(recipe) {
  activeRecipe = recipe;
  $('#recipeTitle').textContent = recipe.name;
  $('#recipeDescription').textContent = recipe.description;
  $('#recipeIngredients').innerHTML = recipe.ingredients.map(([id, amount]) => `<div class="ingredient"><strong>${amount}</strong> ${item(id)?.unit || ''} ${ingredientName(id)}</div>`).join('');
  $('#recipeSteps').innerHTML = recipe.steps.map(step => `<div class="step">${step}</div>`).join('');
  const missing = missingFor(recipe);
  $('#makeDrinkBtn').disabled = missing.length > 0;
  $('#makeDrinkBtn').textContent = missing.length ? `Missing ${missing.map(([id])=>ingredientName(id)).join(', ')}` : 'Mark drink made';
  $('#recipeDialog').showModal();
}

function markMade() {
  if (!activeRecipe || !canMake(activeRecipe)) return;
  activeRecipe.ingredients.forEach(([id, amount]) => { const inv = item(id); if (inv) inv.amount = Math.max(0, +(inv.amount - amount).toFixed(2)); });
  saveInventory(); renderAll();
  $('#recipeDialog').close();
  const text = `${activeRecipe.name} recorded. I updated the inventory and checked the reorder levels.`;
  addMessage(text, 'ai'); setBartenderLine(text, true);
}

async function startBartender() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'user', width:{ideal:1280}, height:{ideal:720} }, audio:true });
    $('#camera').srcObject = stream;
    await $('#camera').play();
    $('#camera').style.display = 'block';
    $('#cameraPlaceholder').style.display = 'none';
    $('#cameraStatus').textContent = 'Camera active';
    $('#listenBtn').disabled = false;
    $('#startBtn').textContent = 'Bartender active';
    $('#startBtn').disabled = true;
    beginPresenceDetection();
    const welcome = 'The bar is open. Step up and tell me what sounds good.';
    addMessage(welcome, 'ai'); setBartenderLine(welcome, true);
  } catch (err) {
    const msg = 'Camera or microphone permission was not granted. The inventory and recipe features still work normally.';
    addMessage(msg, 'ai'); setBartenderLine(msg);
  }
}

function beginPresenceDetection() {
  const video = $('#camera'), canvas = $('#visionCanvas'), ctx = canvas.getContext('2d', { willReadFrequently:true });
  canvas.width = 160; canvas.height = 90;
  clearInterval(presenceTimer);
  presenceTimer = setInterval(() => {
    if (video.readyState < 2) return;
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const frame = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    if (lastFrame) {
      let diff = 0;
      for (let i=0;i<frame.length;i+=16) diff += Math.abs(frame[i]-lastFrame[i]) + Math.abs(frame[i+1]-lastFrame[i+1]) + Math.abs(frame[i+2]-lastFrame[i+2]);
      const motion = diff / (frame.length/16);
      const present = motion > 22;
      $('#presenceIndicator').textContent = present ? 'Guest detected — welcome' : 'Watching for a guest…';
      if (present && !greeted) {
        greeted = true;
        const greeting = 'Welcome to the bar. What are you in the mood for?';
        addMessage(greeting,'ai'); setBartenderLine(greeting,true);
        setTimeout(()=>greeted=false, 30000);
      }
    }
    lastFrame = new Uint8ClampedArray(frame);
  }, 900);
}

function setupRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    $('#voiceStatus').textContent = 'Voice input unavailable';
    return;
  }
  recognition = new SR();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.onstart = () => { $('#voiceStatus').textContent = 'Listening…'; $('#listenBtn').textContent = 'Listening…'; };
  recognition.onend = () => { $('#voiceStatus').textContent = 'Voice ready'; $('#listenBtn').textContent = '🎙 Talk'; };
  recognition.onerror = () => { $('#voiceStatus').textContent = 'Try again'; };
  recognition.onresult = e => respondTo(e.results[0][0].transcript);
}

$('#startBtn').addEventListener('click', startBartender);
$('#listenBtn').addEventListener('click', () => recognition?.start());
$('#stopVoiceBtn').addEventListener('click', () => speechSynthesis.cancel());
$('#chatForm').addEventListener('submit', e => { e.preventDefault(); const text=$('#chatInput').value; $('#chatInput').value=''; respondTo(text); });
$('#clearChatBtn').addEventListener('click', () => $('#chatLog').innerHTML='');
$('#moodFilter').addEventListener('change', () => renderDrinks());
document.querySelectorAll('[data-prompt]').forEach(btn => btn.addEventListener('click', () => respondTo(btn.dataset.prompt)));
$('#speakRecipeBtn').addEventListener('click', () => activeRecipe && speak(`${activeRecipe.name}. ${activeRecipe.steps.map((s,i)=>`Step ${i+1}. ${s}`).join(' ')}`));
$('#makeDrinkBtn').addEventListener('click', markMade);
$('#addItemBtn').addEventListener('click', () => $('#itemDialog').showModal());
$('#closeItemDialog').addEventListener('click', () => $('#itemDialog').close());
$('#itemForm').addEventListener('submit', e => {
  e.preventDefault();
  const name=$('#itemName').value.trim();
  inventory.push({ id:`custom-${Date.now()}`, name, amount:Number($('#itemAmount').value), unit:$('#itemUnit').value.trim(), threshold:Number($('#itemThreshold').value) });
  saveInventory(); renderAll(); e.target.reset(); $('#itemUnit').value='oz'; $('#itemDialog').close();
});
$('#resetInventoryBtn').addEventListener('click', () => { inventory=structuredClone(defaultInventory); saveInventory(); renderAll(); });

setupRecognition(); renderAll();
addMessage('Welcome. I know your inventory, can suggest drinks, guide each step aloud, and deduct ingredients when a drink is made.','ai');

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
