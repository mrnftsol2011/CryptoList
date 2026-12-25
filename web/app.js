const $ = s => document.querySelector(s)
const icons = {
  plus:'M12 5v14M5 12h14', moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  sort:'M7 20V4L3 8m14-4v16l4-4', refresh:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1',
  star:'M12 2 15 8.5 22 9.5 17 14.5 18.3 22 12 18.3 5.7 22 7 14.5 2 9.5 9 8.5Z',
  edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
}
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
for (const [selector, name] of Object.entries({'#add':'plus','#export':'download','.search':'search','.order':'sort','#refresh':'refresh','#pins':'star'})) {
  $(selector).insertAdjacentHTML('afterbegin',icon(name))
}
function theme(dark) {
  document.documentElement.classList.toggle('dark',dark)
  $('#theme').innerHTML = icon(dark?'sun':'moon')
  localStorage.setItem('crypto-theme',dark?'dark':'light')
}
theme(localStorage.getItem('crypto-theme')==='dark')
$('#theme').onclick = () => theme(!document.documentElement.classList.contains('dark'))

const symbols = {
 BTC:'<circle r="50" fill="#ff981b"/><text text-anchor="middle" y="24" transform="rotate(14)" font-size="72" font-family="Segoe UI Symbol,Arial" font-weight="bold" fill="white">₿</text>',
 ETH:'<circle r="50" fill="#647ff6"/><path fill="white" d="M0-37-22 0 0 13 22 0ZM-22 5 0 36 22 5 0 18Z"/><path fill="#99b3ff" d="M0-37V13L22 0ZM0 18V36L22 5Z"/><path fill="#3455cd" opacity=".6" d="M0-8-22 0 0 13 22 0Z"/>',
 SOL:'<circle r="50" fill="#11121d"/><path fill="#37f5b0" d="M-21-24H31L21-13H-31Z"/><path fill="#50bde6" d="M-31-6H21L31 5H-21Z"/><path fill="#aa65ff" d="M-21 12H31L21 23H-31Z"/>'
}
function medallion(name,x,y,scale,angle) {
  const rim = {BTC:'#ab5315',ETH:'#3238a9',SOL:'#393459'}[name]
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
    <g transform="scale(.83 1)">
    <circle cx="-6" cy="6" r="51" fill="${rim}"/>
    <circle cx="-3" cy="3" r="51" fill="${rim}"/>
    ${symbols[name]}<circle r="49" fill="url(#gloss)" stroke="#fff" stroke-opacity=".55"/>
    <circle r="43" fill="none" stroke="#fff" stroke-opacity=".32"/></g></g>`
}
$('#art').innerHTML = `<defs><linearGradient id="gloss" x2=".6" y2="1"><stop stop-color="white" stop-opacity=".63"/><stop offset=".48" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="#25134c" stop-opacity=".28"/></linearGradient></defs>
${Array.from({length:12},(_,i)=>`<ellipse cx="292" cy="132" rx="${175+i*13}" ry="${64+i*8}" transform="rotate(-19 292 132)" stroke="#d0c6ff" stroke-opacity="${.45-i*.032}" fill="none"/>`).join('')}
${[[97,84],[378,212],[475,80],[185,189],[326,30]].map(([x,y])=>`<path transform="translate(${x} ${y})" fill="#fff" d="M0-9Q1 0 9 0Q1 1 0 9Q-1 1-9 0Q-1-1 0-9"/>`).join('')}
${medallion('ETH',174,105,1.12,-22)}${medallion('SOL',397,128,1.13,22)}${medallion('BTC',285,143,1.81,-4)}`

const form = $('form')
const search = $('.search input')
const favorites = new Set(JSON.parse(localStorage.getItem('crypto-pins') || '[]'))
let coins = [], filtered = [], pinnedOnly = false, editing, timer
function toast(text) {
  $('#toast').textContent = text
  $('#toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(()=>$('#toast').hidden=true,2800)
}
function action(type,title,fn) {
  const btn = document.createElement('button')
  btn.className = 'icon ' + (type==='remove'?'delete':type)
  btn.title = title
  btn.setAttribute('aria-label',title)
  btn.innerHTML = icon(type)
  btn.onclick = fn
  return btn
}
function pin(id) {
  if (favorites.has(id)) favorites.delete(id)
  else favorites.add(id)
  localStorage.setItem('crypto-pins',JSON.stringify([...favorites]))
  render()
}
function row(c) {
  const el = document.createElement('article')
  el.className = 'grid'
  el.innerHTML = '<div class="asset"><span class="coin"></span><span></span></div><code></code><div class="note"></div><div class="actions"></div>'
  const logo = el.querySelector('.coin')
  if (Object.hasOwn(symbols,c.ticker)) logo.innerHTML = '<svg viewBox="-50 -50 100 100">'+symbols[c.ticker]+'</svg>'
  else logo.textContent = c.ticker.slice(0,2)
  el.querySelector('.asset span:last-child').textContent = c.name
  el.querySelector('code').textContent = c.ticker
  el.querySelector('.note').textContent = c.note || '—'
  const star = action('star','Избранное · '+c.ticker,()=>pin(c.id))
  star.setAttribute('aria-pressed',favorites.has(c.id))
  el.prepend(star)
  el.querySelector('.actions').append(action('edit','Изменить '+c.ticker,()=>edit(c)),action('remove','Удалить '+c.ticker,()=>remove(c)))
  return el
}
function render() {
  const q = search.value.trim().toLowerCase()
  filtered = coins.filter(c=>(!pinnedOnly || favorites.has(c.id)) &&
    [c.name,c.ticker,c.note].some(value=>value.toLowerCase().includes(q)))
  const key = $('select').value
  if (key==='old') filtered.reverse()
  if (['ticker','name'].includes(key)) filtered.sort((a,b)=>a[key].localeCompare(b[key],'ru'))
  const n = coins.filter(c=>favorites.has(c.id)).length
  $('#summary').textContent = 'В коллекции: '+coins.length+'   ·   В избранном: '+n
  $('#all small').textContent = coins.length
  $('#pins small').textContent = n
  $('#all').setAttribute('aria-pressed',!pinnedOnly)
  $('#pins').setAttribute('aria-pressed',pinnedOnly)
  $('#rows').replaceChildren(...filtered.map(row))
  if (!filtered.length) {
    const empty = document.createElement('div')
    empty.className='empty'
    empty.textContent = q?'Ничего не найдено. Попробуйте другой запрос.':pinnedOnly?'Нажмите на звезду рядом с монетой.':'Добавьте первую монету в коллекцию.'
    $('#rows').append(empty)
  }
  $('#count').textContent = 'Показано: '+filtered.length+' из '+coins.length
  $('#export').disabled = !filtered.length
}
async function request(method='GET',id,body) {
  const res = await fetch(id?'/api/'+id:'/api',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if (!res.ok) throw Error(({400:'Проверьте название и тикер',409:'Такой тикер уже есть',429:'Повторите через пару секунд',404:'Запись удалена. Обновите список.'})[res.status] || 'Ошибка сервера '+res.status)
  $('#server').textContent = 'Сервер '+res.headers.get('X-Instance')
  $('#server').classList.remove('off')
  return res.json()
}
async function load() {
  try { coins = await request(); render() }
  catch (e) { $('#server').textContent='Нет связи';$('#server').classList.add('off');toast(e.message) }
}
function edit(c) {
  editing=c?.id
  $('#editor h2').textContent=c?'Изменить монету':'Новая монета'
  form.coin.value=c?.name || ''
  form.ticker.value=c?.ticker || ''
  form.note.value=c?.note || ''
  $('[role=alert]').textContent=''
  $('#editor').showModal()
}
form.onsubmit=async event=>{
  event.preventDefault()
  $('.primary').disabled=true
  try {
    const c=await request(editing?'PUT':'POST',editing,{name:form.coin.value,ticker:form.ticker.value,note:form.note.value})
    if (editing) coins=coins.map(x=>x.id===c.id?c:x)
    else { coins.unshift(c);pinnedOnly=false;search.value='' }
    $('#editor').close()
    render()
    toast(editing?'Изменения сохранены':'Монета добавлена')
  } catch(e){ $('[role=alert]').textContent=e.message }
  finally { $('.primary').disabled=false }
}
function remove(c) {
  $('#confirm p').textContent=c.name+' ('+c.ticker+') и заметка будут удалены.'
  $('#confirm').showModal()
  $('#remove').onclick=async()=>{
    $('#remove').disabled=true
    try {
      await request('DELETE',c.id)
      coins=coins.filter(x=>x.id!==c.id)
      if (favorites.has(c.id)) pin(c.id)
      render()
      toast('Монета удалена')
    } catch(e){toast(e.message)}
    finally {$('#confirm').close();$('#remove').disabled=false}
  }
}
$('#export').onclick=()=>{
  const data=filtered.map(c=>({...c,favorite:favorites.has(c.id)}))
  const a=document.createElement('a')
  a.download='cryptolist.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('#add').onclick=()=>edit()
$('#cancel').onclick=()=>$('#editor').close()
$('#keep').onclick=()=>$('#confirm').close()
$('#refresh').onclick=load
$('#all').onclick=()=>{pinnedOnly=false;render()}
$('#pins').onclick=()=>{pinnedOnly=true;render()}
$('select').onchange=search.oninput=render
document.onkeydown=e=>{
 if(e.key==='/' && !document.querySelector('dialog[open]') && document.activeElement!==search){
   e.preventDefault();search.focus()
 }
}
load()
