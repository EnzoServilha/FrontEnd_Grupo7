export function voltarComFallback(navigate, fallback, options = {}) {
  const indiceHistorico = Number(window.history.state?.idx);

  if (Number.isInteger(indiceHistorico) && indiceHistorico > 0) {
    navigate(-1);
    return;
  }

  navigate(fallback, { replace: true, ...options });
}
