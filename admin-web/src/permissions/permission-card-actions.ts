const cardActionPaths={
  edit:'<path d="m10.8 2.8 2.4 2.4M3 13l.6-3.4L11 2.2a1.7 1.7 0 0 1 2.4 2.4L6 12l-3 .9ZM3 14h10"/>',
  permissions:'<circle cx="5.2" cy="5.2" r="3"/><path d="m7.4 7.4 6.4 6.4m-3.8-3.8 1.8-1.8m.4 4 1.8-1.8"/>',
  stores:'<path d="M3 7.6v5.6h10V7.6M2.2 5.7 3.6 3h8.8l1.4 2.7v.8a1.5 1.5 0 0 1-2.9.4 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9-.4v-.8ZM6.5 13.2V9.7h3v3.5"/>',
  members:'<circle cx="6" cy="5.3" r="2.2"/><path d="M1.7 13v-1.1a4.3 4.3 0 0 1 8.6 0V13m1.1-9.8a2.2 2.2 0 0 1 0 4.3m.6 1.3a3.2 3.2 0 0 1 2.4 3.1V13"/>',
  copy:'<rect x="5.2" y="5.2" width="8" height="8" rx="1.4"/><path d="M10.8 3.2A1.4 1.4 0 0 0 9.4 1.8H3.2a1.4 1.4 0 0 0-1.4 1.4v6.2a1.4 1.4 0 0 0 1.4 1.4"/>',
  records:'<rect x="3" y="2.4" width="10" height="11.2" rx="1.5"/><path d="M5.3 5.2h5.4M5.3 8h5.4m-5.4 2.8h3.2"/>',
  disable:'<circle cx="8" cy="8" r="5.6"/><path d="m4 4 8 8"/>',
  enable:'<circle cx="8" cy="8" r="5.6"/><path d="m5.3 8 1.8 1.8 3.5-3.6"/>',
  send:'<path d="m2 7 12-5-4 12-2.5-5L2 7Zm5.5 2L14 2"/>',
  open:'<path d="M8 3v10M3 8h10"/>',
  remove:'<path d="M2.4 4h11.2M6 4V2.5h4V4M4 4l.6 9.4h6.8L12 4M6.5 6.5v4.6m3-4.6v4.6"/>',
};
export const cardActionLabel=(icon:keyof typeof cardActionPaths,label:string)=>`<svg aria-hidden="true" class="pc-card-action-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${cardActionPaths[icon]}</svg><span>${label}</span>`;
