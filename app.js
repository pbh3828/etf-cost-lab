const $=s=>document.querySelector(s);let years=10;
const money=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const amountValue=()=>Number($('#amount').value.replace(/[^0-9]/g,''))||0;
async function loadIndices(){
 const [indices,meta]=await Promise.all([fetch('/api/indices').then(r=>r.json()),fetch('/api/meta').then(r=>r.json())]);
 $('#indexSelect').innerHTML=indices.map(x=>`<option value="${x.value}">${x.label} (${x.count})</option>`).join('');
 document.querySelector('.data-date').innerHTML=`데이터 기준일 <b>${meta.updatedAt.slice(0,7).replace('-','.')}</b>`;
 if(meta.sample) document.querySelector('.notice p').prepend('현재 DB에는 예시 데이터가 들어 있습니다. ');
}
async function render(){
 $('#calculate').disabled=true;$('#calculate').firstChild.textContent='계산 중... ';
 try{
  const response=await fetch('/api/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({indexKey:$('#indexSelect').value,amount:amountValue(),years,returnRate:Number($('#returnRate').value)})});
  if(!response.ok)throw Error('계산 API 오류');const {result:rows}=await response.json();if(!rows.length)throw Error('비교할 ETF가 없습니다.');
  const gap=rows[0].value-rows.at(-1).value;$('#resultPeriod').textContent=years+'년';
  $('#insight').innerHTML=`가장 저렴한 상품을 고르면 최고 비용 상품보다 <strong>${money(gap)}</strong> 더 남을 수 있어요.`;
  $('#cards').innerHTML=rows.map((x,i)=>`<article class="etf-card ${i===0?'best':''}">${i===0?'<span class="best-badge">실질 비용 1위</span>':''}<div class="company">${x.company} · ${x.code}</div><h3>${x.name}</h3><div class="cost-line"><span>총보수</span><b>${x.base_fee.toFixed(4)}%</b></div><div class="cost-line"><span>기타비용</span><b>${x.extra_cost.toFixed(4)}%</b></div><div class="cost-line"><span>매매중개수수료율</span><b>${x.trade_fee.toFixed(4)}%</b></div><div class="cost-line total-cost"><span>실질 비용</span><b>${x.annual_cost.toFixed(4)}%</b></div><div class="value-label">${years}년 뒤 예상 평가액</div><div class="future-value">${money(x.value)}</div><a class="source-link" href="${x.source_url}" target="_blank" rel="noopener">공시 ${x.disclosure_date} ↗</a></article>`).join('');
  const max=Math.max(...rows.map(x=>x.value));$('#chart').innerHTML=rows.map(x=>`<div class="bar-group"><div class="bar" style="height:${Math.max(35,x.value/max*120)}px" title="평가액 ${money(x.value)}"></div><div class="bar cost" style="height:${Math.max(7,x.cumulative_cost/max*120)}px" title="누적 비용 ${money(x.cumulative_cost)}"></div><span class="bar-label">${x.name.split(' ')[0]}</span></div>`).join('');
 }catch(e){$('#insight').textContent='데이터를 불러오지 못했습니다: '+e.message}finally{$('#calculate').disabled=false;$('#calculate').firstChild.textContent='실질 비용 다시 계산하기 '}
}
$('#amount').addEventListener('blur',e=>e.target.value=amountValue().toLocaleString('ko-KR'));
$('#minus').onclick=()=>{years=Math.max(1,years-1);$('#period').textContent=years;render()};
$('#plus').onclick=()=>{years=Math.min(50,years+1);$('#period').textContent=years;render()};
$('#calculate').onclick=render;$('#indexSelect').onchange=render;$('#returnRate').onchange=render;
loadIndices().then(render).catch(e=>$('#insight').textContent='서버 연결 실패: '+e.message);
