import { useState } from "react";
import Input from "../components/Input";
import Button from "../components/Button";
import styles from "./Login.module.css";
import Logo from "../components/Logo";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../provider/api";
import { useFeedback } from "../components/FeedbackProvider";
import { salvarUsuarioSessao } from "../utils/auth";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showError } = useFeedback();
  const [form, setForm] = useState({ email: "", senha: "" });
  const [carregando, setCarregando] = useState(false);

  function handleChange(campo) {
    return (event) => {
      setForm((dadosAtuais) => ({
        ...dadosAtuais,
        [campo]: event.target.value,
      }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setCarregando(true);

    try {
      const resposta = await api.post("/usuarios/login", {
        email: form.email.trim(),
        senha: form.senha,
      });

      const usuario = resposta?.data ?? {};
      const usuarioId = usuario.userId ?? usuario.id;

      if (!usuario.email || usuarioId == null) {
        showError("A resposta do login não contém os dados necessários.", "Falha no login");
        return;
      }

      let role;
      try {
        const respostaCompleta = await api.get(`/usuarios/${usuarioId}`);
        role = respostaCompleta?.data?.permissao?.nome ?? null;
      } catch (error) {
        const mensagem =
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          "Não foi possível carregar os dados da conta.";
        showError(mensagem, "Falha no login");
        return;
      }

      salvarUsuarioSessao({
        nome: usuario.nome,
        email: usuario.email,
        role,
      });

      const destino = location.state?.from?.pathname;
      navigate(destino && destino !== "/" ? destino : "/dashboard", { replace: true });
    } catch (error) {
      const mensagem =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Não foi possível realizar o login. Verifique suas credenciais.";

      showError(mensagem, "Falha no login");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.logo}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              height="24px"
              viewBox="0 -960 960 960"
              width="24px"
              fill="#0256CC"
            >
              <path d="m370-80-16-128q-13-5-24.5-12T307-235l-119 50L78-375l103-78q-1-7-1-13.5v-27q0-6.5 1-13.5L78-585l110-190 119 50q11-8 23-15t24-12l16-128h220l16 128q13 5 24.5 12t22.5 15l119-50 110 190-103 78q1 7 1 13.5v27q0 6.5-2 13.5l103 78-110 190-118-50q-11 8-23 15t-24 12L590-80H370Zm70-80h79l14-106q31-8 57.5-23.5T639-327l99 41 39-68-86-65q5-14 7-29.5t2-31.5q0-16-2-31.5t-7-29.5l86-65-39-68-99 42q-22-23-48.5-38.5T533-694l-13-106h-79l-14 106q-31 8-57.5 23.5T321-633l-99-41-39 68 86 64q-5 15-7 30t-2 32q0 16 2 31t7 30l-86 65 39 68 99-42q22 23 48.5 38.5T427-266l13 106Zm42-180q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Zm-2-140Z" />
            </svg>
          </div>
          <Logo />
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formGroup}>
            <Input
              label="Email"
              type="email"
              placeholder="seu@email.com"
              posicaoLabel="cima"
              value={form.email}
              onChange={handleChange("email")}
              autoComplete="email"
            />
          </div>

          <div className={styles.formGroup}>
            <Input
              label="Senha"
              type="password"
              placeholder="••••••••"
              posicaoLabel="cima"
              value={form.senha}
              onChange={handleChange("senha")}
              autoComplete="current-password"
            />
          </div>


          <div className={styles.buttonContainer}>
            <Button type="submit" disabled={carregando}>
              {carregando ? "Entrando..." : "Entrar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login;
