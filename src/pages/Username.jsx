import { useParams } from "react-router-dom";
import "../styles/Username.css";

export default function Username() {
  const { username } = useParams();

  return (
    <section>
      <h1 className="username-heading">{username}</h1>
    </section>
  );
}