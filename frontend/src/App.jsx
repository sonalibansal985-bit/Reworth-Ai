import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Valuation from './pages/Valuation.jsx'
import ModelArena from './pages/ModelArena.jsx'
import TimeMachine from './pages/TimeMachine.jsx'
import AskReworth from './pages/AskReworth.jsx'
import DataPlayground from './pages/DataPlayground.jsx'

function NotFound() {
  return (
    <div className="container-rw flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="eyebrow">404</div>
      <h1 className="mt-4 font-display text-5xl text-forest">Page not found</h1>
      <p className="mt-3 text-sm text-muted">This route is not part of ReWorth AI.</p>
      <Link to="/" className="btn-primary mt-7">
        Return home
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="/valuation" element={<Valuation />} />
        <Route path="/model-arena" element={<ModelArena />} />
        <Route path="/time-machine" element={<TimeMachine />} />
        <Route path="/ask-reworth" element={<AskReworth />} />
        <Route path="/data-playground" element={<DataPlayground />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
