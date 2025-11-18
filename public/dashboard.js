console.log("dashboard.js loaded");

// fetch normalized data
async function fetchData(){
  try {
    const res = await fetch("/api/data-normalized");
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("Gagal fetch data:", err);
    return [];
  }
}

/* Utility: safe label shortener */
function shortLabel(s, max=30){
  if(!s) return "";
  return s.length>max ? s.slice(0,max-1)+"…" : s;
}

/* main render */
(async function main(){
  const raw = await fetchData();
  if(!raw.length){
    console.warn("Data kosong atau gagal dibaca.");
    document.getElementById("totalDaerah").innerText = 0;
    return;
  }

  // FILTER TERHADAP TAHUN
  const tahunSet = new Set(raw.map(r => r.tahun).filter(Boolean));
  const tahunArr = Array.from(tahunSet).sort();
  const selTahun = document.getElementById("filterTahun");
  tahunArr.forEach(t=>{
    const opt = document.createElement("option");
    opt.value = t; opt.textContent = t;
    selTahun.appendChild(opt);
  });

  // reactive re-render when filter change
  selTahun.addEventListener("change", ()=> render(raw, selTahun.value));

  // initial render
  render(raw, "all");
})();

function render(dataRaw, tahunFilter){
  // filter
  const data = tahunFilter && tahunFilter !== "all" ? dataRaw.filter(d=>String(d.tahun)===String(tahunFilter)) : dataRaw;

  // compute sets
  const daerahSet = new Set(data.map(d=>d.nama).filter(Boolean));
  const indikatorSet = new Set(data.map(d=>d.indikator).filter(Boolean));

  // compute nilai array and avg
  const nilaiList = data.map(d=> Number.isFinite(d.nilai) ? Number(d.nilai) : null).filter(n=>n!==null);
  const avgAll = nilaiList.length ? (nilaiList.reduce((a,b)=>a+b,0)/nilaiList.length).toFixed(2) : "0.00";

  document.getElementById("totalDaerah").innerText = daerahSet.size;
  document.getElementById("totalIndikator").innerText = indikatorSet.size;
  document.getElementById("avgNilai").innerText = avgAll;

  // Chart 1: avg per daerah
  const daerah = Array.from(daerahSet);
  const avgPerDaerah = daerah.map(k=>{
    const rows = data.filter(r=>r.nama===k && Number.isFinite(r.nilai));
    if(!rows.length) return 0;
    return (rows.reduce((a,b)=>a+Number(b.nilai),0)/rows.length).toFixed(2);
  });

  // Chart 2: avg per tahun (based on filtered dataRaw)
  const tahunCounts = {};
  data.forEach(r=>{
    if(!r.tahun || !Number.isFinite(r.nilai)) return;
    tahunCounts[r.tahun] = tahunCounts[r.tahun] || [];
    tahunCounts[r.tahun].push(Number(r.nilai));
  });
  const tahunLabels = Object.keys(tahunCounts).sort();
  const avgPerTahun = tahunLabels.map(t=>{
    const arr = tahunCounts[t];
    return (arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(2);
  });

  // Chart Kategori
  const kategori = {sangatBaik:0,baik:0,cukup:0,kurang:0};
  nilaiList.forEach(n=>{
    if(n>=80) kategori.sangatBaik++;
    else if(n>=60) kategori.baik++;
    else if(n>=40) kategori.cukup++;
    else kategori.kurang++;
  });

  // Chart Sub-indikator counts (top 10)
  const subCounts = {};
  data.forEach(r=>{
    if(!r.sub) return;
    subCounts[r.sub] = (subCounts[r.sub]||0)+1;
  });
  const subSorted = Object.entries(subCounts).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const subLabels = subSorted.map(s=>shortLabel(s[0],30));
  const subValues = subSorted.map(s=>s[1]);

  // Radar: indikator profile for first daerah (if exists)
  const sampleDaerah = daerah[0] || null;
  const indikatorList = Array.from(new Set(data.map(d=>d.indikator).filter(Boolean)));
  const radarData = indikatorList.map(ind=>{
    const rows = data.filter(r=>r.indikator===ind && r.nama===sampleDaerah && Number.isFinite(r.nilai));
    if(!rows.length) return 0;
    return (rows.reduce((a,b)=>a+Number(b.nilai),0)/rows.length).toFixed(2);
  });

  // Render table preview
  const tbody = document.querySelector("#dataTable tbody");
  tbody.innerHTML = "";
  data.slice(0,200).forEach(r=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.kode ?? ""}</td>
                    <td>${r.nama ?? ""}</td>
                    <td>${r.indikator ?? ""}</td>
                    <td>${r.sub ?? ""}</td>
                    <td>${r.nilai ?? ""}</td>
                    <td>${r.tahun ?? ""}</td>`;
    tbody.appendChild(tr);
  });

  // destroy previous charts if exist (avoid overlay)
  const chartsToDestroy = ["chartPerDaerah","chartPerTahun","chartKategori","chartSubIndikator","chartRadar","chartDonut"];
  chartsToDestroy.forEach(id=>{
    const c = document.getElementById(id);
    if(c && c._chartInstance) {
      try { c._chartInstance.destroy(); } catch(e){}
    }
  });

  // helper create and store instance
  function makeChart(id, cfg){
    const ctx = document.getElementById(id).getContext("2d");
    const inst = new Chart(ctx, cfg);
    document.getElementById(id)._chartInstance = inst;
    return inst;
  }

  // draw charts
  makeChart("chartPerDaerah", {
    type: "bar",
    data: { labels: daerah, datasets: [{ label: "Rata-rata Nilai", data: avgPerDaerah, backgroundColor: '#2563eb55' }] },
    options: { responsive:true, scales:{ y:{ beginAtZero:true } }, plugins:{ legend:{ display:false } } }
  });

  makeChart("chartPerTahun", {
    type: "bar",
    data: { labels: tahunLabels, datasets: [{ label: "Rata-rata/Tahun", data: avgPerTahun, backgroundColor: '#10b98155' }] },
    options: { responsive:true, scales:{ y:{ beginAtZero:true } }, plugins:{ legend:{ display:false } } }
  });

  makeChart("chartKategori", {
    type: "pie",
    data: { labels: ["80-100","60-79","40-59","<40"], datasets:[{ data:[kategori.sangatBaik,kategori.baik,kategori.cukup,kategori.kurang] }] },
    options: { responsive:true }
  });

  makeChart("chartSubIndikator", {
    type: "bar",
    data: { labels: subLabels, datasets: [{ label:"Jumlah", data: subValues, backgroundColor: '#ef444455' }] },
    options: { indexAxis: 'y', responsive:true, plugins:{ legend:{ display:false } } }
  });

  makeChart("chartRadar", {
    type: "radar",
    data: { labels: indikatorList, datasets: [{ label: sampleDaerah || "Contoh", data: radarData, fill:true, backgroundColor:'#f9731655' }] },
    options: { responsive:true }
  });

  makeChart("chartDonut", {
    type: "doughnut",
    data: { labels: ["80-100","60-79","40-59","<40"], datasets: [{ data:[kategori.sangatBaik,kategori.baik,kategori.cukup,kategori.kurang] }] },
    options: { responsive:true }
  });

  // update radar label
  document.getElementById("radarLabel").innerText = sampleDaerah ? `Contoh: ${sampleDaerah}` : "Contoh: -";
}
