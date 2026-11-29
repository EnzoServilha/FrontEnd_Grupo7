export function tratarTecladoFormulario(event) {
  if (
    event.key !== "Enter" ||
    event.nativeEvent.isComposing
  ) {
    return;
  }

  if (event.ctrlKey) {
    event.preventDefault();

    if (event.repeat) return;

    const formulario = event.currentTarget;
    const botaoSalvar = formulario.querySelector(
      'button[type="submit"]',
    );

    if (botaoSalvar && !botaoSalvar.disabled) {
      formulario.requestSubmit(botaoSalvar);
    }

    return;
  }

  if (event.target instanceof HTMLInputElement) {
    event.preventDefault();
  }
}