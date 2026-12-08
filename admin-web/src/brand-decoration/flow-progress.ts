export function renderDecorationFlowProgress(step: number, titles: readonly string[], label: string) {
    return `<nav class="bd-flow-progress" aria-label="${label}">
            <ol class="bd-flow-steps" style="--bd-step-count:${titles.length}">${titles.map((title, index) =>
                `<li ${step === index + 1 ? 'aria-current="step"' : ''}><span class="bd-step-number" aria-hidden="true">${index + 1}</span>${title}</li>`).join('')}</ol>
            <p class="bd-flow-progress-compact" aria-current="step">第 ${step} 步 / 共 ${titles.length} 步 · ${titles[step - 1]}</p>
        </nav><div class="bd-flow-meter" aria-hidden="true"><i style="width:${step / titles.length * 100}%"></i></div>`;
}
