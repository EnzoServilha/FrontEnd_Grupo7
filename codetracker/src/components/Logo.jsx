import { useNavigate } from "react-router-dom";
import styles from "./Logo.module.css";

function Logo() {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className={styles.logoButton}
      onClick={() => navigate("/dashboard")}
      aria-label="Ir para o dashboard"
    >
      <h1 className={styles.title}>
        Code <span>Tracker</span>
      </h1>
    </button>
  );
}

export default Logo;
