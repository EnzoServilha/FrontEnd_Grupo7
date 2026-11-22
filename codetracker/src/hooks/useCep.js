import { useCallback, useEffect, useRef, useState } from "react";
import { consultarCep } from "../provider/cep";

export function useCep() {
  const [consultando, setConsultando] = useState(false);
  const [erroConsulta, setErroConsulta] = useState("");

  const consultaAtualRef = useRef(null);

  const cancelarConsulta = useCallback(() => {
    const consulta = consultaAtualRef.current;

    consultaAtualRef.current = null;
    consulta?.abort();

    setConsultando(false);
    setErroConsulta("");
  }, []);

  const buscarCep = useCallback(async (cep) => {
    // Uma consulta nova substitui a anterior.
    consultaAtualRef.current?.abort();

    const controller = new AbortController();
    consultaAtualRef.current = controller;

    setConsultando(true);
    setErroConsulta("");

    let tempoEsgotado = false;

    const temporizador = setTimeout(() => {
      tempoEsgotado = true;
      controller.abort();
    }, 8000);

    try {
      const endereco = await consultarCep(cep, {
        signal: controller.signal,
      });

      // Ignora respostas de consultas canceladas ou substituídas.
      if (consultaAtualRef.current !== controller) {
        return null;
      }

      return endereco;
    } catch (error) {
      if (consultaAtualRef.current !== controller) {
        return null;
      }

      if (tempoEsgotado) {
        setErroConsulta(
          "A consulta demorou demais. Tente novamente ou preencha o endereço manualmente.",
        );
      } else if (error instanceof TypeError) {
        setErroConsulta(
          "Não foi possível conectar ao serviço de CEP. Você pode preencher o endereço manualmente.",
        );
      } else {
        setErroConsulta(
          error?.message || "Não foi possível consultar o CEP.",
        );
      }

      return null;
    } finally {
      clearTimeout(temporizador);

      if (consultaAtualRef.current === controller) {
        consultaAtualRef.current = null;
        setConsultando(false);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      const consulta = consultaAtualRef.current;

      consultaAtualRef.current = null;
      consulta?.abort();
    };
  }, []);

  return {
    buscarCep,
    cancelarConsulta,
    consultando,
    erroConsulta,
  };
}