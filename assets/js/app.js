import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, doc, updateDoc, deleteDoc, serverTimestamp, query, orderBy } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Firebase web config identifies the project; protect access with Authentication and Firestore Rules.
const firebaseConfig = {
  apiKey: "AIzaSyCFbB33NPQ2Zk1zs0eSbz5LLU0JGeD2UMI",
  authDomain: "sruthilogs.firebaseapp.com",
  projectId: "sruthilogs",
  storageBucket: "sruthilogs.firebasestorage.app",
  messagingSenderId: "909240421559",
  appId: "1:909240421559:web:f48f12dd8c5b394a295132",
  measurementId: "G-DQDRYSKHMZ"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0);
const number = (n) => new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(Number(n)||0);
const dateText = (s) => s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "—";
const today = () => new Date().toISOString().slice(0,10);
let records = {credits:[],spendings:[],loads:[]};
let currentPage = "dashboard", editing = null, financeChart = null, loadChart = null, modal;
const collections = ["credits","spendings","loads"];

function showLoading(show){$("loadingOverlay").classList.toggle("d-none",!show)}
function toast(message){$("toastMessage").textContent=message;bootstrap.Toast.getOrCreateInstance($("appToast")).show()}
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function emptyRow(cols,message="No records found yet."){return `<tr><td colspan="${cols}" class="empty-cell">${message}</td></tr>`}
function sum(items,fn=(x)=>x.amount){return items.reduce((a,x)=>a+(Number(fn(x))||0),0)}
function loadCalc(v){
  const revenue=(+v.weight||0)*(+v.sellingPerTon||0);
  const purchase=(+v.weight||0)*(+v.buyingPerTon||0);
  const expenses=v.vehicleType==="own"?(+v.diesel||0)+(+v.driverBeta||0)+(+v.otherAmount||0):(+v.rentCost||0);
  return {revenue,purchase,expenses,profit:revenue-purchase-expenses};
}
function allActivity(){
  const a=[
    ...records.credits.map(x=>({date:x.date,type:"Credit",detail:x.source==="Others"?x.otherName:x.source,amount:+x.amount||0})),
    ...records.spendings.map(x=>({date:x.date,type:"Spending",detail:x.payTo,amount:+x.amount||0})),
    ...records.loads.map(x=>({date:x.date,type:"Load",detail:`${x.vehicleNumber||"Vehicle"} · ${x.destination||"—"}`,amount:loadCalc(x).profit}))
  ];
  return a.sort((x,y)=>(y.date||"").localeCompare(x.date||"")).slice(0,8);
}
async function loadData(){
  showLoading(true);
  try{
    for(const name of collections){
      const snap=await getDocs(query(collection(db,name),orderBy("date","desc")));
      records[name]=snap.docs.map(d=>({id:d.id,...d.data()}));
    }
    renderAll();
  }catch(err){console.error(err);toast("Could not load data. Check Firestore rules and indexes.");}
  finally{showLoading(false)}
}
function setPage(page){
  currentPage=page;
  document.querySelectorAll(".page-section").forEach(el=>el.classList.add("d-none"));
  $(`${page}Page`).classList.remove("d-none");
  document.querySelectorAll(".side-nav .nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  $("pageHeading").textContent=({dashboard:"Dashboard",credits:"Credit management",spendings:"Spending management",loads:"Load management",reports:"Reports & analytics"})[page];
  $("sidebar").classList.remove("open");
  if(page==="reports")renderReports();
}
function renderAll(){renderDashboard();renderCredits();renderSpendings();renderLoads();renderReports()}
function renderDashboard(){
  const credit=sum(records.credits),spend=sum(records.spendings),own=records.loads.filter(x=>x.vehicleType==="own"),rent=records.loads.filter(x=>x.vehicleType==="rent");
  const ownProfit=sum(own,x=>loadCalc(x).profit),rentProfit=sum(rent,x=>loadCalc(x).profit),profit=ownProfit+rentProfit;
  $("statCredit").textContent=money(credit);$("statSpending").textContent=money(spend);$("statProfit").textContent=money(profit);$("statLoads").textContent=records.loads.length;
  $("statLoadMix").textContent=`${own.length} own · ${rent.length} rented`;$("statCashflow").textContent=money(credit-spend);
  $("statOwnProfit").textContent=money(ownProfit);$("statRentProfit").textContent=money(rentProfit);$("statWeight").textContent=`${number(sum(records.loads,x=>x.weight))} tons`;
  $("recentActivity").innerHTML=allActivity().map(x=>`<tr><td>${dateText(x.date)}</td><td><span class="type-pill ${x.type==="Credit"?"pill-credit":x.type==="Spending"?"pill-spending":"pill-own"}">${x.type}</span></td><td>${escapeHtml(x.detail)}</td><td class="text-end ${x.type==="Load"?(x.amount<0?"profit-negative":"profit-positive"):""}">${money(x.amount)}</td></tr>`).join("")||emptyRow(4);
  renderCharts();
}
function renderCharts(){
  const year=new Date().getFullYear(),months=Array.from({length:12},(_,i)=>new Date(year,i,1).toLocaleString("en-IN",{month:"short"}));
  const byMonth=(arr)=>months.map((_,i)=>sum(arr.filter(x=>x.date&&new Date(`${x.date}T00:00:00`).getFullYear()===year&&new Date(`${x.date}T00:00:00`).getMonth()===i)));
  if(financeChart)financeChart.destroy();
  financeChart=new Chart($("financeChart"),{type:"bar",data:{labels:months,datasets:[{label:"Credit",data:byMonth(records.credits),backgroundColor:"#2563eb",borderRadius:5,barThickness:10},{label:"Spending",data:byMonth(records.spendings),backgroundColor:"#f4b942",borderRadius:5,barThickness:10}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:7,font:{size:10}}}},scales:{x:{grid:{display:false},ticks:{font:{size:9}}},y:{beginAtZero:true,grid:{color:"#eff2f6"},ticks:{font:{size:9},callback:v=>"₹"+number(v)}}}}});
  if(loadChart)loadChart.destroy();
  loadChart=new Chart($("loadChart"),{type:"doughnut",data:{labels:["Own vehicle","Rent vehicle"],datasets:[{data:[records.loads.filter(x=>x.vehicleType==="own").length,records.loads.filter(x=>x.vehicleType==="rent").length],backgroundColor:["#2563eb","#f4b942"],borderWidth:0,hoverOffset:5}]},options:{responsive:true,maintainAspectRatio:false,cutout:"76%",plugins:{legend:{display:false}}}});
}
function filtered(arr,search,from,to,fields){const q=(search||"").toLowerCase();return arr.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to)&&(!q||fields(x).some(v=>String(v||"").toLowerCase().includes(q))))}
function actions(type,id){return `<button class="action-btn" title="Edit" data-action="edit" data-type="${type}" data-id="${id}"><i class="bi bi-pencil"></i></button><button class="action-btn" title="Delete" data-action="delete" data-type="${type}" data-id="${id}"><i class="bi bi-trash"></i></button>`}
function renderCredits(){
  const a=records.credits, total=sum(a), from=(s)=>sum(a.filter(x=>x.source===s));
  $("creditTotal").textContent=money(total);$("creditSaburi").textContent=money(from("Saburi"));$("creditSuresh").textContent=money(from("Suresh Milli"));$("creditOthers").textContent=money(from("Others"));
  const rows=filtered(a,$("creditSearch").value,$("creditFrom").value,$("creditTo").value,x=>[x.source,x.otherName,x.note]);
  $("creditRows").innerHTML=rows.map(x=>`<tr><td>${dateText(x.date)}</td><td><b>${escapeHtml(x.source==="Others"?x.otherName:x.source)}</b></td><td>${escapeHtml(x.note||"—")}</td><td class="text-end profit-positive">${money(x.amount)}</td><td class="text-end">${actions("credits",x.id)}</td></tr>`).join("")||emptyRow(5);
}
function renderSpendings(){
  const a=records.spendings,total=sum(a);$("spendingTotal").textContent=money(total);
  $("spendingCash").textContent=money(sum(a.filter(x=>x.method==="Cash")));$("spendingUpi").textContent=money(sum(a.filter(x=>["PhonePe","Google Pay","UPI"].includes(x.method))));
  $("spendingOther").textContent=money(sum(a.filter(x=>!["Cash","PhonePe","Google Pay","UPI"].includes(x.method))));
  const rows=filtered(a,$("spendingSearch").value,$("spendingFrom").value,$("spendingTo").value,x=>[x.payTo,x.method,x.note]);
  $("spendingRows").innerHTML=rows.map(x=>`<tr><td>${dateText(x.date)}</td><td><b>${escapeHtml(x.payTo)}</b></td><td>${escapeHtml(x.method)}</td><td>${escapeHtml(x.note||"—")}</td><td class="text-end profit-negative">${money(x.amount)}</td><td class="text-end">${actions("spendings",x.id)}</td></tr>`).join("")||emptyRow(6);
}
function renderLoads(){
  const a=records.loads,own=a.filter(x=>x.vehicleType==="own"),rent=a.filter(x=>x.vehicleType==="rent");
  $("loadsTotal").textContent=a.length;$("loadsOwn").textContent=own.length;$("loadsRent").textContent=rent.length;$("loadsProfit").textContent=money(sum(a,x=>loadCalc(x).profit));
  const q=$("loadSearch").value.toLowerCase(),from=$("loadFrom").value,to=$("loadTo").value,type=$("loadTypeFilter").value;
  const rows=a.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to)&&(!type||x.vehicleType===type)&&(!q||[x.vehicleNumber,x.driverName,x.vehicleOwner,x.destination,x.fromAddress].some(v=>String(v||"").toLowerCase().includes(q))));
  $("loadRows").innerHTML=rows.map(x=>{const c=loadCalc(x);return `<tr><td>${dateText(x.date)}</td><td><b>${escapeHtml(x.vehicleNumber)}</b></td><td><span class="type-pill ${x.vehicleType==="own"?"pill-own":"pill-rent"}">${x.vehicleType==="own"?"Own":"Rent"}</span></td><td>${escapeHtml(x.destination==="Others"?x.otherDestination:x.destination)}</td><td class="text-end">${number(x.weight)} t</td><td class="text-end">${money(c.revenue)}</td><td class="text-end ${c.profit<0?"profit-negative":"profit-positive"}">${money(c.profit)}</td><td class="text-end">${actions("loads",x.id)}</td></tr>`}).join("")||emptyRow(8);
}
function renderReports(){
  const credit=sum(records.credits),spend=sum(records.spendings),profit=sum(records.loads,x=>loadCalc(x).profit);
  $("reportCredit").textContent=money(credit);$("reportSpend").textContent=money(spend);$("reportCash").textContent=money(credit-spend);$("reportProfit").textContent=money(profit);
  const groups={};records.credits.forEach(x=>{const name=x.source==="Others"?(x.otherName||"Others"):x.source;groups[name]??={count:0,total:0};groups[name].count++;groups[name].total+=+x.amount||0});
  $("customerReportRows").innerHTML=Object.entries(groups).map(([name,v])=>`<tr><td><b>${escapeHtml(name)}</b></td><td class="text-end">${v.count}</td><td class="text-end profit-positive">${money(v.total)}</td></tr>`).join("")||emptyRow(3,"No credit records yet.");
  const vehicles={};records.loads.forEach(x=>{const k=x.vehicleNumber||"Not specified";vehicles[k]??={type:x.vehicleType,count:0,profit:0};vehicles[k].count++;vehicles[k].profit+=loadCalc(x).profit});
  $("vehicleReportRows").innerHTML=Object.entries(vehicles).map(([name,v])=>`<tr><td><b>${escapeHtml(name)}</b></td><td>${v.type==="own"?"Own":"Rent"}</td><td class="text-end">${v.count}</td><td class="text-end ${v.profit<0?"profit-negative":"profit-positive"}">${money(v.profit)}</td></tr>`).join("")||emptyRow(4,"No load records yet.");
}
const field=(label,name,type="text",required=true,extra="")=>`<div class="col-md-6"><label class="form-label">${label}${required?" *":""}</label><input class="form-control" name="${name}" type="${type}" ${required?"required":""} ${extra}></div>`;
const selectField=(label,name,opts,required=true)=>`<div class="col-md-6"><label class="form-label">${label}${required?" *":""}</label><select class="form-select" name="${name}" ${required?"required":""}>${opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join("")}</select></div>`;
function openForm(type,id=null){
  editing=id?{type,id}:null;
  const old=id?records[type].find(x=>x.id===id):{};
  $("recordForm").dataset.type=type;$("recordForm").dataset.id=id||"";
  $("modalEyebrow").textContent=id?"UPDATE RECORD":"NEW RECORD";
  $("modalTitle").textContent=({credits:"Credit entry",spendings:"Spending entry",loads:"Load details"})[type];
  let html="";
  if(type==="credits"){
    html=`<div class="row g-3">${selectField("Credit from / source","source",[["Saburi","Saburi"],["Suresh Milli","Suresh Milli"],["Others","Others"]])}<div class="col-md-6" id="creditOtherWrap"><label class="form-label">Other person / business name *</label><input class="form-control" name="otherName" placeholder="Enter name"></div>${field("Date","date","date",true,`value="${today()}"`)}${field("Amount (₹)","amount","number",true,'min="0.01" step="0.01"') }<div class="col-12"><label class="form-label">Note (optional)</label><textarea class="form-control" name="note" rows="2" placeholder="Transaction details"></textarea></div></div>`;
  }else if(type==="spendings"){
    html=`<div class="row g-3">${field("Pay to whom","payTo")}${field("Date","date","date",true,`value="${today()}"`)}${field("Amount (₹)","amount","number",true,'min="0.01" step="0.01"')}${selectField("How to pay","method",[["Cash","Cash"],["PhonePe","PhonePe"],["Google Pay","Google Pay"],["UPI","UPI"],["Bank Transfer","Bank transfer"],["Other","Other"]])}<div class="col-12"><label class="form-label">Note (optional)</label><textarea class="form-control" name="note" rows="2"></textarea></div></div>`;
  }else{
    html=`<div class="vehicle-switch mb-3"><button type="button" data-vehicle="own" class="active"> <i class="bi bi-truck me-1"></i> Own vehicle</button><button type="button" data-vehicle="rent"><i class="bi bi-truck-flatbed me-1"></i> Rent vehicle</button></div><input type="hidden" name="vehicleType" value="own"><div class="row g-3" id="loadFields"></div><div class="calculation-box" id="profitPreview"><div class="d-flex justify-content-between align-items-center mb-2"><span class="form-label mb-0">LIVE PROFIT ESTIMATE</span><span class="big-profit" id="previewProfit">₹0</span></div><div class="calc-line"><span>Selling revenue</span><b id="previewRevenue">₹0</b></div><div class="calc-line"><span>Buying cost</span><b id="previewBuying">₹0</b></div><div class="calc-line"><span>Vehicle and other expenses</span><b id="previewExpenses">₹0</b></div><div class="calc-line calc-total"><span>Estimated net load profit</span><b id="previewNet">₹0</b></div></div><div class="form-hint mt-2">Profit = (weight × selling rate) − (weight × buying rate) − applicable vehicle expenses.</div>`;
  }
  $("recordFormBody").innerHTML=html;
  if(old&&id)fillForm(old);
  if(type==="credits"){const source=$('recordForm').elements.source;source.addEventListener("change",toggleCreditOther);toggleCreditOther();if(old?.source==="Others")$("creditOtherWrap").classList.remove("d-none");}
  if(type==="loads"){setupLoadForm(old,id);}
  modal.show();
}
function toggleCreditOther(){const form=$("recordForm");const wrap=$("creditOtherWrap");if(!wrap)return;wrap.classList.toggle("d-none",form.elements.source.value!=="Others");form.elements.otherName.required=form.elements.source.value==="Others";}
function fillForm(old){
  const form=$("recordForm");Object.entries(old).forEach(([k,v])=>{if(form.elements[k]&&typeof v!=="object")form.elements[k].value=v??""});
}
function setupLoadForm(old={},isEdit=false){
  const form=$("recordForm"),fields=$("loadFields");
  const draw=(type)=>{
    form.elements.vehicleType.value=type;
    document.querySelectorAll("[data-vehicle]").forEach(b=>b.classList.toggle("active",b.dataset.vehicle===type));
    const common=`${field("Date","date","date",true,`value="${old.date||today()}"`)}${type==="own"?field("Driver name","driverName"):field("Vehicle owner name","vehicleOwner")}${field("Vehicle number","vehicleNumber")}${field("Weight (in tons)","weight","number",true,'min="0.01" step="0.01"')}${field("From address","fromAddress")}${selectField("To address","destination",[["Saburi","Saburi"],["Suresh Milli","Suresh Milli"],["Others","Others"]])}<div class="col-md-6 destination-other d-none"><label class="form-label">Other destination name *</label><input class="form-control" name="otherDestination" placeholder="Enter destination"></div>`;
    const specific=type==="own"?`${field("Driver beta (₹)","driverBeta","number",false,'min="0" step="0.01" value="0"')}${field("Diesel amount (₹)","diesel","number",false,'min="0" step="0.01" value="0"')}${field("Other amount (₹)","otherAmount","number",false,'min="0" step="0.01" value="0"')}<div class="col-12 other-note-wrap d-none"><label class="form-label">Note for other amount *</label><textarea class="form-control" name="otherNote" rows="2" placeholder="Explain the other expense"></textarea></div>`:`${field("Vehicle rent cost (₹)","rentCost","number",true,'min="0" step="0.01"')}`;
    fields.innerHTML=common+
      (type==="own"?`<div class="col-12"><div class="form-section-title">VEHICLE EXPENSES</div></div>${specific}`:`${specific}`)+
      `<div class="col-12"><div class="form-section-title">LOAD PRICING</div></div>${field("Buying amount per ton (₹)","buyingPerTon","number",true,'min="0" step="0.01"')}${field("Selling amount per ton (₹)","sellingPerTon","number",true,'min="0" step="0.01"')}${type==="rent"?`${field("Customer amount received (₹)","customerReceived","number",false,'min="0" step="0.01" value="0"')}${field("Vehicle rent paid (₹)","rentPaid","number",false,'min="0" step="0.01" value="0"')}`:`${field("Customer amount received (₹)","customerReceived","number",false,'min="0" step="0.01" value="0"')}${field("Buying amount paid (₹)","buyingPaid","number",false,'min="0" step="0.01" value="0"')}`}<div class="col-12"><label class="form-label">Note (optional)</label><textarea class="form-control" name="note" rows="2"></textarea></div>`;
    if(isEdit){Object.entries(old).forEach(([k,v])=>{if(form.elements[k]&&typeof v!=="object")form.elements[k].value=v??""});}
    const dest=form.elements.destination;dest.value=old.destination||"Saburi";toggleDestination();
    dest.addEventListener("change",toggleDestination);
    const otherInput=form.elements.otherAmount;if(otherInput){otherInput.addEventListener("input",toggleOtherNote);toggleOtherNote()}
    fields.querySelectorAll("input").forEach(i=>i.addEventListener("input",updatePreview));
    updatePreview();
  };
  draw(old.vehicleType||"own");
  document.querySelectorAll("[data-vehicle]").forEach(b=>b.addEventListener("click",()=>draw(b.dataset.vehicle)));
  function toggleDestination(){const wrap=fields.querySelector(".destination-other");wrap.classList.toggle("d-none",form.elements.destination.value!=="Others");form.elements.otherDestination.required=form.elements.destination.value==="Others"}
  function toggleOtherNote(){const wrap=fields.querySelector(".other-note-wrap");if(!wrap)return;const needed=(+form.elements.otherAmount.value||0)>0;wrap.classList.toggle("d-none",!needed);form.elements.otherNote.required=needed}
  function updatePreview(){const v=Object.fromEntries(new FormData(form).entries());v.vehicleType=form.elements.vehicleType.value;const c=loadCalc(v);$("previewProfit").textContent=money(c.profit);$("previewProfit").style.color=c.profit<0?"#dc2626":"#168044";$("previewRevenue").textContent=money(c.revenue);$("previewBuying").textContent=money(c.purchase);$("previewExpenses").textContent=money(c.expenses);$("previewNet").textContent=money(c.profit)}
}
async function saveRecord(event){
  event.preventDefault();const form=event.currentTarget,type=form.dataset.type,id=form.dataset.id,fd=new FormData(form),data=Object.fromEntries(fd.entries());
  if(type==="credits"&&data.source!=="Others")data.otherName="";
  if(type==="loads"){
    data.vehicleType=form.elements.vehicleType.value;
    if(data.destination!=="Others")data.otherDestination="";
    if(data.vehicleType==="own"){data.rentCost=0;data.vehicleOwner="";}else{data.driverName="";data.driverBeta=0;data.diesel=0;data.otherAmount=0;data.otherNote="";}
    ["amount","weight","driverBeta","diesel","otherAmount","buyingPerTon","sellingPerTon","rentCost","customerReceived","buyingPaid","rentPaid"].forEach(k=>{if(k in data)data[k]=Number(data[k]||0)});
    if(data.vehicleType==="own"&&data.otherAmount>0&&!data.otherNote.trim()){toast("Please add a note for the other amount.");return}
    const c=loadCalc(data);data.calculatedRevenue=c.revenue;data.calculatedBuyingCost=c.purchase;data.calculatedExpenses=c.expenses;data.calculatedProfit=c.profit;
    const sale=c.revenue;data.customerBalance=Math.max(0,sale-(+data.customerReceived||0));
    const supplierCost=data.vehicleType==="own"?c.purchase:(+data.rentCost||0);
    const supplierPaid=data.vehicleType==="own"?(+data.buyingPaid||0):(+data.rentPaid||0);
    data.supplierBalance=Math.max(0,supplierCost-supplierPaid);
  }else{data.amount=Number(data.amount||0)}
  if(type==="credits"&&data.source==="Others"&&!data.otherName.trim()){toast("Enter the other person or business name.");return}
  const numericFields=["amount","weight","driverBeta","diesel","otherAmount","buyingPerTon","sellingPerTon","rentCost","customerReceived","buyingPaid","rentPaid","calculatedRevenue","calculatedBuyingCost","calculatedExpenses","calculatedProfit","customerBalance","supplierBalance"];
  numericFields.forEach(k=>{if(k in data)data[k]=Number(data[k]||0)});
  try{
    $("saveRecordBtn").disabled=true;
    if(id)await updateDoc(doc(db,type,id),{...data,updatedAt:serverTimestamp()});
    else await addDoc(collection(db,type),{...data,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    modal.hide();toast(id?"Record updated successfully.":"Record saved successfully.");await loadData();
  }catch(err){console.error(err);toast(err.code==="permission-denied"?"Permission denied. Check Firestore security rules.":"Could not save record. Please try again.");}
  finally{$("saveRecordBtn").disabled=false}
}
async function handleTableAction(e){
  const b=e.target.closest("[data-action]");if(!b)return;const {action,type,id}=b.dataset;
  if(action==="edit"){openForm(type,id);return}
  if(action==="delete"&&confirm("Delete this record permanently?")){
    try{await deleteDoc(doc(db,type,id));toast("Record deleted.");await loadData()}catch(err){console.error(err);toast("Could not delete record. Check permissions.")}
  }
}
function exportCsv(){
  const rows=[["Category","Date","Name / Details","Amount / Profit"]];
  records.credits.forEach(x=>rows.push(["Credit",x.date,x.source==="Others"?x.otherName:x.source,x.amount]));
  records.spendings.forEach(x=>rows.push(["Spending",x.date,x.payTo,x.amount]));
  records.loads.forEach(x=>rows.push(["Load",x.date,`${x.vehicleNumber} (${x.vehicleType})`,loadCalc(x).profit]));
  const csv=rows.map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`sruthi-transport-report-${today()}.csv`;a.click();URL.revokeObjectURL(url);
}
function init(){
  modal=new bootstrap.Modal($("recordModal"));
  $("todayLabel").textContent=new Date().toLocaleDateString("en-IN",{weekday:"long",day:"2-digit",month:"long",year:"numeric"});
  document.querySelectorAll(".side-nav [data-page]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.go)));
  $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("addCreditBtn").addEventListener("click",()=>openForm("credits"));$("addSpendingBtn").addEventListener("click",()=>openForm("spendings"));$("addLoadBtn").addEventListener("click",()=>openForm("loads"));
  $("recordForm").addEventListener("submit",saveRecord);document.body.addEventListener("click",handleTableAction);
  $("refreshButton").addEventListener("click",loadData);$("exportCsv").addEventListener("click",exportCsv);
  [["creditSearch","creditFrom","creditTo",renderCredits],["spendingSearch","spendingFrom","spendingTo",renderSpendings],["loadSearch","loadFrom","loadTo","loadTypeFilter",renderLoads]].forEach(group=>group.slice(0,-1).forEach(id=>$(id).addEventListener("input",group[group.length-1])));
  $("loadTypeFilter").addEventListener("change",renderLoads);
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();$("loginError").textContent="";$("loginButton").disabled=true;
    const email=$("loginUsername").value.trim().toLowerCase(),password=$("loginPassword").value;
    // Use the exact email created in Firebase Authentication.
    try{await signInWithEmailAndPassword(auth,email,password)}
    catch(err){console.error(err);$("loginError").textContent="Login failed. Check your credentials and Firebase Authentication setup."}
    finally{$("loginButton").disabled=false}
  });
  $("logoutButton").addEventListener("click",()=>signOut(auth));
  onAuthStateChanged(auth,user=>{
    $("loginScreen").classList.toggle("d-none",!!user);$("appShell").classList.toggle("d-none",!user);
    if(user)loadData();
  });
}
init();
