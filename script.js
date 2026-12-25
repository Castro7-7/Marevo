"use strict";
/* MAREVO — catálogo, carrossel, busca, categorias e contadores.
   Reconstruído mantendo conteudo.json como fonte única dos conteúdos. */
const $ = (s, el=document) => el.querySelector(s);
const norm = s => (s||"").toString().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const escUrl = u => { try { return encodeURI(u||"#"); } catch { return "#"; } };
const isExternal = u => /^https?:\/\//i.test(u||"");

let livros = [], categorias = [], catAtiva = "todos", termo = "";
const labels = new Map();

function autorTexto(a){ return Array.isArray(a) ? a.join(", ") : (a||""); }
function normalizar(raw){
  return {
    id: raw.id || norm(raw.titulo).replace(/[^a-z0-9]+/g,"-"),
    titulo: raw.titulo || "Sem título",
    autor: autorTexto(raw.autor),
    descricao: raw.descricao || "",
    imagem: raw.imagem || "",
    alt: raw.alt || ("Capa de " + (raw.titulo||"conteúdo") + " - MAREVO"),
    link: raw.arquivo || raw.link || "#",
    categorias: Array.isArray(raw.categorias) ? raw.categorias : []
  };
}

const grid = $("#library-list"), track = $("#carousel-track"),
      chipsEl = $("#category-list"), countEl = $("#result-count"),
      emptyEl = $("#empty-state"), errorEl = $("#error-state"),
      searchInput = $("#search-input");

function filtrados(){
  const t = norm(termo);
  return livros.filter(l =>
    (catAtiva === "todos" || l.categorias.includes(catAtiva)) &&
    (!t || norm([l.titulo,l.autor,l.descricao,l.id,l.categorias.map(c=>labels.get(c)||c).join(" ")].join(" ")).includes(t))
  );
}

const reveal = "IntersectionObserver" in window ? new IntersectionObserver(es=>{
  es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); reveal.unobserve(e.target); } });
},{rootMargin:"80px"}) : null;

function card(l){
  const el = document.createElement("article"); el.className="card"; el.dataset.book=l.id;
  const cover = document.createElement("div"); cover.className="cover";
  const img = document.createElement("img");
  img.src = escUrl(l.imagem); img.alt = l.alt; img.loading="lazy"; img.decoding="async"; img.width=600; img.height=800;
  img.addEventListener("error",()=>{ img.remove(); }, {once:true});
  const views = document.createElement("span"); views.className="views"; views.title="Visualizações";
  views.innerHTML = "👁 <span data-views>—</span>";
  cover.append(img, views);
  const info = document.createElement("div"); info.className="info";
  const h = document.createElement("h3"); h.textContent=l.titulo;
  const au = document.createElement("p"); au.className="author"; au.textContent=l.autor;
  const de = document.createElement("p"); de.className="desc"; de.textContent=l.descricao;
  const tags = document.createElement("div"); tags.className="tags";
  l.categorias.forEach(c=>{ const s=document.createElement("span"); s.className="tag"; s.textContent=labels.get(c)||c; tags.append(s); });
  const a = document.createElement("a"); a.className="btn"; a.href=escUrl(l.link); a.textContent="Ver detalhes";
  a.dataset.book=l.id;
  if(isExternal(l.link)){ a.target="_blank"; a.rel="noopener noreferrer"; }
  info.append(h, au, de, tags, a);
  el.append(cover, info);
  if(reveal) reveal.observe(el); else el.classList.add("in");
  return el;
}

function render(){
  const lista = filtrados();
  grid.replaceChildren(...lista.map(card));
  emptyEl.hidden = lista.length > 0;
  countEl.textContent = lista.length === livros.length
    ? lista.length + " conteúdos no catálogo"
    : lista.length + " de " + livros.length + " conteúdos";
  aplicarViews();
}

function renderChips(){
  chipsEl.replaceChildren(...categorias.map(c=>{
    const b=document.createElement("button");
    b.type="button"; b.className="chip"; b.textContent=c.nome;
    b.setAttribute("aria-pressed", String(c.id===catAtiva));
    b.addEventListener("click",()=>{
      catAtiva=c.id;
      chipsEl.querySelectorAll(".chip").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
      render();
    });
    return b;
  }));
}

function renderCarrossel(){
  track.replaceChildren(...livros.map(l=>{
    const a=document.createElement("a"); a.className="slide"; a.href=escUrl(l.link); a.dataset.book=l.id;
    if(isExternal(l.link)){ a.target="_blank"; a.rel="noopener noreferrer"; }
    const img=document.createElement("img");
    img.src=escUrl(l.imagem); img.alt=l.alt; img.loading="lazy"; img.decoding="async"; img.width=420; img.height=560;
    img.addEventListener("error",()=>img.remove(),{once:true});
    const s=document.createElement("span"); s.textContent=l.titulo;
    a.append(img,s); return a;
  }));
}

/* Carrossel: setas, arrastar nativo (scroll-snap) e autoplay que pausa
   no hover, no toque, no foco e quando a aba está oculta. */
let autoplay=null;
function passo(dir){
  const item=track.querySelector(".slide"); if(!item) return;
  if(track.scrollBy) track.scrollBy({left:dir*(item.offsetWidth+16),behavior:"smooth"}); else track.scrollLeft+=dir*(item.offsetWidth+16);
  if(dir>0 && track.scrollLeft+track.clientWidth>=track.scrollWidth-8)
    if(track.scrollTo) track.scrollTo({left:0,behavior:"smooth"}); else track.scrollLeft=0;
}
function ligarAutoplay(){
  pararAutoplay();
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  autoplay=setInterval(()=>{ if(!document.hidden) passo(1); },4000);
}
function pararAutoplay(){ if(autoplay) clearInterval(autoplay); autoplay=null; }
$("#prev").addEventListener("click",()=>{ passo(-1); ligarAutoplay(); });
$("#next").addEventListener("click",()=>{ passo(1); ligarAutoplay(); });
["pointerenter","focusin","touchstart"].forEach(ev=>track.addEventListener(ev,pararAutoplay,{passive:true}));
["pointerleave","focusout"].forEach(ev=>track.addEventListener(ev,ligarAutoplay));

let debounce=null;
searchInput.addEventListener("input",()=>{
  clearTimeout(debounce);
  debounce=setTimeout(()=>{ termo=searchInput.value; render(); },120);
});
$("#clear-filters").addEventListener("click",()=>{
  termo=""; searchInput.value=""; catAtiva="todos"; renderChips(); render(); searchInput.focus();
});
$("#retry").addEventListener("click",carregar);

/* Contadores (Firebase) carregados tardiamente: o catálogo funciona
   mesmo se o Firebase falhar. Sem coleta de IP/localização. */
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyClvq1ZwxUr1ACwXP0esfBbHR95U_QejWI",
    authDomain: "biblioteca-b73c3.firebaseapp.com",
    databaseURL: "https://biblioteca-b73c3-default-rtdb.firebaseio.com",
    projectId: "biblioteca-b73c3",
    storageBucket: "biblioteca-b73c3.firebasestorage.app",
    messagingSenderId: "19441912897",
    appId: "1:19441912897:web:e0a5ecde56a25657db0ac0",
    measurementId: "G-1FPNRPMM9R"
  };
let db=null;
function carregarScript(src){
  return new Promise((res,rej)=>{ const s=document.createElement("script"); s.src=src; s.onload=res; s.onerror=rej; document.head.append(s); });
}
async function iniciarContadores(){
  try{
    await carregarScript("https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js");
    await carregarScript("https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js");
    firebase.initializeApp(FIREBASE_CONFIG);
    db=firebase.database();
    const totalRef=db.ref("totalVisits");
    totalRef.on("value",snap=>{ $("#totalVisits").textContent=snap.val()||0; });
    if(!sessionStorage.getItem("visited")){
      totalRef.transaction(v=>(v||0)+1);
      sessionStorage.setItem("visited","true");
    }
    aplicarViews();
  }catch(e){ /* contadores são opcionais */ }
}
function aplicarViews(){
  if(!db) return;
  document.querySelectorAll(".card[data-book]").forEach(el=>{
    const span=el.querySelector("[data-views]"); if(!span||span.dataset.bound) return;
    span.dataset.bound="1";
    db.ref("books/"+el.dataset.book).on("value",snap=>{ span.textContent=snap.val()||0; });
  });
}
document.addEventListener("click",e=>{
  const a=e.target.closest("a[data-book]");
  if(a && db) db.ref("books/"+a.dataset.book).transaction(v=>(v||0)+1);
});

async function carregar(){
  errorEl.hidden=true;
  grid.replaceChildren(...Array.from({length:8},()=>{
    const d=document.createElement("div"); d.className="skel"; return d;
  }));
  try{
    const data=await (async()=>{
      if(window.fetch){
        const res=await fetch("conteudo.json",{cache:"no-cache"});
        if(!res.ok) throw new Error("HTTP "+res.status);
        return res.json();
      }
      return new Promise((res,rej)=>{
        const x=new XMLHttpRequest(); x.open("GET","conteudo.json");
        x.onload=()=>{ try{ res(JSON.parse(x.responseText)); }catch(e){ rej(e); } };
        x.onerror=rej; x.send();
      });
    })();
    livros=(data.livros||[]).map(normalizar);
    const usadas=new Set(livros.flatMap(l=>l.categorias));
    categorias=(data.categorias||[]).filter(c=>c.id==="todos"||usadas.has(c.id));
    usadas.forEach(id=>{ if(!categorias.some(c=>c.id===id)) categorias.push({id,nome:id.replace(/-/g," ").replace(/\b\w/g,ch=>ch.toUpperCase())}); });
    categorias.forEach(c=>labels.set(c.id,c.nome));
    $("#stat-items").textContent=livros.length;
    $("#stat-cats").textContent=categorias.filter(c=>c.id!=="todos").length;
    renderChips(); renderCarrossel(); render(); ligarAutoplay();
    if("requestIdleCallback" in window) requestIdleCallback(iniciarContadores,{timeout:3000});
    else setTimeout(iniciarContadores,800);
  }catch(e){
    grid.replaceChildren(); countEl.textContent="Erro ao carregar o catálogo.";
    errorEl.hidden=false;
  }
}
carregar();
window.__MAREVO={recarregar:carregar,get livros(){return livros;}};
