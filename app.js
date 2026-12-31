const $=s=>document.querySelector(s), all=s=>document.querySelectorAll(s)
function updateExperience(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now).map(p=>[p.type,Number(p.value)]))
 const months=(parts.year-2025)*12+parts.month-5-(parts.day<26?1:0)
 const years=Math.floor(months/12), m=months%12
 const ongoing=years+1
 const suffix=ongoing%100>=11&&ongoing%100<=13?'th':({1:'st',2:'nd',3:'rd'}[ongoing%10]||'th')
 $('#tenure').textContent=[years?years+(years===1?' yr':' yrs'):'',m?m+(m===1?' mo':' mos'):''].filter(Boolean).join(' ')
 $('#workYear').textContent=ongoing+suffix+' year'
}
updateExperience()
setInterval(updateExperience,3600000)
const groups=[
['Programming','Languages',['SQL|SQL & Advanced SQL','PY|Python','PS|PySpark','SQL|Spark SQL']],
['Azure','Cloud Services',['ADF|Azure Data Factory (ADF)','DB|Azure Databricks','ADLS|Azure Data Lake Storage Gen2 (ADLS)','SQL|Azure SQL Database','SYN|Azure Synapse Analytics','Blob|Azure Blob Storage','KV|Azure Key Vault','FX|Azure Functions','MON|Azure Monitor','EH|Azure Event Hubs']],
['Data Analysis','& Reporting',['BI|Power BI & DAX','XL|Microsoft Excel','EDA|Exploratory Data Analysis','KPI|Revenue & Order Value Analysis','Σ|Descriptive Statistics','QA|Data Cleaning & Reconciliation']],
['Big Data','Technologies',['SP|Apache Spark','K|Apache Kafka','DL|Delta Lake','SS|Spark Structured Streaming','AL|Auto Loader','DLT|Delta Live Tables','UC|Unity Catalog']],
['Data Engineering','Concepts',['ETL|ETL & ELT','Batch|Batch Processing','RT|Real-Time Streaming','B/S/G|Medallion Architecture','DW|Data Warehousing','DM|Data Modeling','Star|Star & Snowflake Schema','SCD|SCD Type 1 & Type 2','INC|Incremental Loading','CDC|Change Data Capture (CDC)','DQ|Data Quality & Validation','OPT|Performance Optimization']],
['Microsoft','Fabric',['OL|OneLake','LH|Lakehouse','DW|Data Warehouse','DF|Dataflow Gen2','DP|Data Pipelines','NB|Fabric Notebooks']],
['Databases','',['SQL|SQL Server','PG|PostgreSQL','MY|MySQL']],
['Version Control','& Deployment',['Git|Git & GitHub','DAB|Databricks Asset Bundles']]]
$('#stack').innerHTML=groups.map(([a,b,rows])=>`<div><h3><strong>${a}</strong> ${b}</h3>${rows.map(v=>{let [k,label]=v.split('|');return '<div class="row"><i aria-hidden="true">'+k+'</i>'+label+'</div>'}).join('')}</div>`).join('')
const projects=[
['Retail sales analytics','Azure · PySpark · SQL · Power BI','I joined transactions with product, customer and store data to compare monthly revenue and average order value across stores.','Azure Data Factory loads sales, products and stores from Azure SQL and customer JSON from a REST API into ADLS Gen2. Databricks notebooks standardize records across Bronze, Silver and Gold Delta tables. SQL checks validate key fields before reporting.','Retail-Sales-Analytics-Azure'],
['Road & traffic analytics','Azure · PySpark · SQL · Power BI','I built a Power BI dashboard to compare traffic volume, average speed and accident severity by district, state and date.','A master Data Factory pipeline runs three processing stages. Databricks prepares road, vehicle, weather, traffic and accident data in Delta Lake. I loaded five tables into Azure SQL over JDBC and used DirectQuery so the dashboard reads the reporting tables directly.',''],
['Earthquake data pipeline','Databricks · PySpark · SQL','I turned the USGS 24-hour GeoJSON feed into a dataset for exploring earthquakes by location, time and magnitude.','Auto Loader ingests raw events. PySpark and SQL standardize timestamps and coordinates, then group events by magnitude. Unity Catalog organizes the tables and controls access.','Youtube_DB_Project'],
['Tokyo Olympics analytics','Azure · PySpark · SQL · Power BI','I prepared Olympic results for comparing medal counts and participation across countries and sports.','Azure Data Factory copies the source files into ADLS Gen2. A Databricks notebook uses PySpark to standardize the data before Azure Synapse SQL queries the transformed files for reporting.','Tokyo-Olympic-Azure-Data-Engineering'],
['Retail sales analysis in SQL','SQL · Data analysis','I explored which product categories drove revenue and when customers placed the most orders.','I created a relational sales table, checked for missing values and used SQL to answer ten business questions. The queries group orders by shift, compare monthly sales and rank customers by total spend.','Sql_Retail_sales_project'],
['Real-time fraud detection','Azure · Streaming','Designed a pipeline to flag unusual transaction frequency and watchlist matches as Kafka events arrive.','The design uses Spark Structured Streaming on Azure Databricks to check required fields and count transactions within event-time windows. Customer and watchlist records add context. The planned output is a set of fraud indicators in PostgreSQL.',''],
['Geospatial Road Network Analysis','GIS · QGIS · Python','Which roads have the most incidents within 50 metres? I tested the question with 12 fictional roads and 120 simulated points.','I matched 64 points to road segments and left 56 outside the distance threshold. Roads 3 and 4 tied with nine matches each. The QGIS map shows how the matching rule works on synthetic data.','Geospatial-Road-Network-Analysis'],
['DataPulse AI','Data quality · JavaScript','I built an offline tool to reconcile retail orders with payments and flag records that need correction.','Of 320 sample orders, 288 passed validation and 32 were rejected. The tool flagged three unusual amounts among the accepted orders and lets reviewers inspect payment mismatches and export rejected rows.','datapulse-ai'],
['UseFirst','JavaScript · Offline app','I built a pantry and meal planner that highlights groceries nearing their use-by date and tracks the value of food used or discarded.','Households can prioritize items due within two days, log partial quantities and plan meals from what remains. The app runs locally in a browser without an account.','usefirst'],
['Bakehouse analytics','Concept','An early idea for exploring bakery sales by product and time of day.','The repository currently contains an introductory README. The proposed analysis would compare product demand by hour to help plan baking schedules.','db_bakehouse_analytics']]
const paths=['Azure SQL + API|Data Factory|Delta Lake|Power BI','Road data|Databricks|Azure SQL|Power BI','USGS feed|Auto Loader|PySpark|Delta Lake','Olympics CSV|ADLS Gen2|PySpark|Synapse','Sales table|SQL checks|Aggregation|Sales trends','Kafka|Spark|Delta Lake|PostgreSQL','Roads|Incidents|50 m match|QGIS map','Orders|Payments|Validation|Review','Pantry|Due dates|Meals|Usage','Sales data|Products|Hourly totals|Demand']

projects.unshift(['FinStream 360 · Banking','Azure Data Factory · ADLS Gen2 · PySpark · Delta Lake · SQL','Verified two Azure Data Factory copies byte for byte. In a separate local PySpark test, 132 reversals reduced settlement exceptions from 161 to 29.','Delta Lake updated zero rows on replay. The dashboard shows a separate one-million-payment Python and SQL run.','FinStream-360'])
paths.unshift('Payments|Version checks|Settlement matching|Dashboard')
$('#projectTotal').textContent=projects.length
for(const name of ['All projects','Azure','PySpark','Power BI','SQL','Streaming','GIS','JavaScript']){
 const btn=document.createElement('button');btn.textContent=name;$('#filters').append(btn)
 btn.onclick=()=>{
 all('#filters button').forEach(b=>b.setAttribute('aria-pressed',b===btn))
 const shown=projects.filter((p,i)=>name==='All projects'||p[1].includes(name))
 $('#count').textContent='Showing '+shown.length+' of '+projects.length+' entries'
 const featured=shown.some(item=>item[4]==='FinStream-360')
 $('#banking').hidden=!featured
 if(featured)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))
 $('#cards').innerHTML=shown.filter(item=>item[4]!=='FinStream-360').map(item=>{const [title,tech,desc,more,repo]=item;return `<article><small>${tech}</small><h3>${title}</h3><p>${desc}</p><div class="flow">${paths[projects.indexOf(item)].split('|').map(x=>'<span>'+x+'</span>').join('')}</div>${repo==='Retail-Sales-Analytics-Azure'?'<a class="shot" href="retail.png" target="_blank"><img loading="lazy" src="retail.png" alt="Retail Data Factory pipeline with four copy activities">View full pipeline screenshot</a>':''}<details><summary>${tech==='Concept'?'Proposed analysis':'Project details'}</summary><p>${more}</p></details>${repo?'<a target="_blank" rel="noopener" href="https://github.com/rajashekhar9390/'+repo+'">View on GitHub</a>':''}</article>`}).join('')
 }
}
$('#filters button').click()
onscroll=()=>{let active='home';all('section').forEach(s=>{if(s.getBoundingClientRect().top<160)active=s.id});if(scrollY+innerHeight>=document.documentElement.scrollHeight-3)active='contact';all('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+active))}
onscroll()
all('.resume').forEach(b=>b.onclick=()=>$('dialog').showModal())
$('#close').onclick=()=>$('dialog').close()
$('.paper img').onclick=e=>e.target.classList.toggle('zoom')
const address='krajashekhar36@gmail.com'
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(address);$('#copy').textContent='Copied';setTimeout(()=>$('#copy').textContent='Copy email',2000)}catch{prompt('Copy email address',address)}}
$('form').onsubmit=e=>{e.preventDefault();let f=new FormData(e.target);window.open('https://mail.google.com/mail/?'+new URLSearchParams({view:'cm',fs:1,to:address,su:'Portfolio inquiry from '+f.get('sender'),body:f.get('message')+'\n\n'+f.get('sender')+'\n'+f.get('email')}),'_blank','noopener')}



const dashboardFrame=document.getElementById('fin360')
if(dashboardFrame){
 const fitDashboard=()=>{
  const panel=dashboardFrame.contentDocument?.querySelector('main')
  if(panel)dashboardFrame.style.setProperty('height',Math.ceil(panel.getBoundingClientRect().height+4)+'px','important')
 }
 dashboardFrame.addEventListener('load',fitDashboard)
 window.addEventListener('resize',fitDashboard)
 fitDashboard()
}
