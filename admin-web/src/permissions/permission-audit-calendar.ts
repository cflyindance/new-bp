export const auditDayKey=(date:Date)=>[date.getFullYear(),date.getMonth()+1,date.getDate()].map(value=>String(value).padStart(2,'0')).join('-');
export function renderAuditCalendar(calendarMonth:Date,rangeStart:string,rangeEnd:string):string {
    const month=(offset:number)=>{
      const date=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+offset,1);
      const days=Array.from({length:42},(_,index)=>{
        const value=new Date(date.getFullYear(),date.getMonth(),index+1-date.getDay());
        const key=auditDayKey(value);
        const outside=value.getMonth()!==date.getMonth();
        return `<button type="button" data-audit-day="${key}" aria-label="${key}" aria-pressed="${!!rangeStart&&key>=rangeStart&&key<=(rangeEnd||rangeStart)}" ${outside?'disabled':''} ${key===auditDayKey(new Date())?'aria-current="date"':''}>${value.getDate()}</button>`;
      }).join('');
      return `<div class="pc-audit-month"><header><button type="button" data-audit-move="-12" aria-label="上一年">«</button><button type="button" data-audit-move="-1" aria-label="上个月">‹</button><strong>${date.getFullYear()}年${date.getMonth()+1}月</strong><button type="button" data-audit-move="1" aria-label="下个月">›</button><button type="button" data-audit-move="12" aria-label="下一年">»</button></header><div class="pc-audit-days">${Array.from('日一二三四五六',day=>`<span>${day}</span>`).join('')}${days}</div></div>`;
    };
    return `<div class="pc-audit-months">${month(0)}${month(1)}</div><footer><button type="button" data-do="audit-today">回到今天</button><button type="button" class="primary" data-do="apply-audit-range" ${rangeEnd?'':'disabled'}>确定</button></footer>`;
}
