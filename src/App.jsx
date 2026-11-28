
import AnimatedBackground from "./components/AnimatedBackground";
import DotGrid from "./components/DotGrid";
import Login from "./pages/Login";

function App() {
  return (
    <>
      <AnimatedBackground />
      <DotGrid />

      <main className="content">
        <Login />
      </main>
    </>
  );
}

export default App;
