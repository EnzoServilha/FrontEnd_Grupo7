import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styles from "./Header.module.css";
import HelpButton from "../helpfeat/HelpButton";

// Rota da tela de login (ajuste se a sua for outra)
const ROTA_LOGIN = "/";

// URL do endpoint de logout no back (ajuste para a sua). Se ainda não existir,
// o componente funciona do mesmo jeito, só não consegue apagar cookie HttpOnly.
const URL_LOGOUT = "http://localhost:8080/usuarios/logout";

// Nome(s) do cookie que guarda o token (ajuste para o nome real)
const COOKIES_DA_SESSAO = ["authToken", "token", "jwt"];

// Chaves de sessão guardadas no navegador, além do cookie
const CHAVES_DA_SESSAO = ["usuarioLogado", "authToken"];

function lerUsuarioLogado() {
  try {
    return JSON.parse(localStorage.getItem("usuarioLogado")) ?? null;
  } catch {
    return null;
  }
}

// Apaga o cookie com e sem domain, para casar com a forma como foi criado.
// O path precisa ser o mesmo usado na criação ("/" na maioria dos casos).
function apagarCookie(nome) {
  const base = `${nome}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  document.cookie = base;
  document.cookie = `${base}; domain=${window.location.hostname}`;
}

function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [usuario] = useState(lerUsuarioLogado);
  const ehAdmin = usuario?.role === "ROLE_ADMIN";

  const navItems = [
    { name: "dashboard", label: "Dashboard", path: "/dashboard" },
    { name: "pecas", label: "Peças", path: "/pecas" },
    { name: "contatos", label: "Contatos", path: "/contatos" },
    { name: "pedidos", label: "Pedidos", path: "/pedidos" },
    { name: "periodo", label: "Período", path: "/periodo" },
  ];

  const isPecasActive =
    location.pathname === "/pecas" || location.pathname === "/entradasESaidas";

  const handleNavClick = (path) => {
    navigate(path);
  };

  const handleLogout = async () => {
    try {
      // Pede ao back para expirar o cookie (essencial se for HttpOnly)
      await fetch(URL_LOGOUT, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Sem endpoint ou sem rede: segue limpando o que for possível no front
    } finally {
      // Cookies acessíveis pelo JavaScript
      COOKIES_DA_SESSAO.forEach(apagarCookie);

      // Storage
      CHAVES_DA_SESSAO.forEach((chave) => {
        localStorage.removeItem(chave);
        sessionStorage.removeItem(chave);
      });

      // replace: o botão "voltar" do navegador não leva de volta às telas protegidas
      navigate(ROTA_LOGIN, { replace: true });
    }
  };

  return (
    <header className={styles.mainHeader}>
      <div className={styles.headerContainer}>
        <button
          type="button"
          className={styles.headerLogo}
          onClick={() => navigate("/dashboard")}
          aria-label="Ir para o dashboard"
        >
          Code <span>Tracker</span>
        </button>

        <nav className={styles.headerNav}>
          {navItems.filter((item) => item.name !== "periodo" || ehAdmin).map((item) => {
            const isActive =
              item.name === "pecas"
                ? isPecasActive
                : location.pathname === item.path;
            return (
              <a
                key={item.name}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.path);
                }}
                className={`${styles.navItem} ${isActive ? styles.active : ""}`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className={styles.headerUser}>
          <HelpButton />
          <button onClick={() => navigate("/usuarios")}>
            <svg
              className={styles.userIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span className={styles.userName}>
              {usuario?.nome ?? "Usuário Conectado"}
            </span>
          </button>

          <button
            type="button"
            className={styles.logoutButton}
            onClick={handleLogout}
            aria-label="Sair"
            title="Sair"
          >
            <svg
              className={styles.userIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span className={styles.logoutLabel}>Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;