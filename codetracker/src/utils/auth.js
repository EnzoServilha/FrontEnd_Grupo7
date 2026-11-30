const CHAVE_USUARIO_SESSAO = "usuarioLogado";
const CHAVES_SESSAO = [CHAVE_USUARIO_SESSAO, "authToken"];

export function lerUsuarioSessao() {
  try {
    const usuario = JSON.parse(sessionStorage.getItem(CHAVE_USUARIO_SESSAO));
    return typeof usuario?.email === "string" ? usuario : null;
  } catch {
    return null;
  }
}

export function salvarUsuarioSessao(usuario) {
  sessionStorage.setItem(CHAVE_USUARIO_SESSAO, JSON.stringify(usuario));
  localStorage.removeItem(CHAVE_USUARIO_SESSAO);
  localStorage.removeItem("authToken");
}

export function limparUsuarioSessao() {
  CHAVES_SESSAO.forEach((chave) => {
    sessionStorage.removeItem(chave);
    localStorage.removeItem(chave);
  });
}
