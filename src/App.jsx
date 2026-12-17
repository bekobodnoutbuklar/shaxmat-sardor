import { useState, useRef, useCallback, useEffect } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'

const PIECE_THEME = (piece) => `https://lichess1.org/assets/base/piece/cg/public/${piece}.svg`

const SIDE_LABEL = { w: 'Oq', b: 'Qora' }

const resetGameRef = (ref) => {
  ref.current = new Chess()
}

export default function App() {
  const gameRef = useRef(new Chess())
  const boardRef = useRef(null)

  const [history, setHistory] = useState([])
  const [lastMove, setLastMove] = useState([])
  const [selected, setSelected] = useState(null)
  const [legalTargets, setLegalTargets] = useState([])
  const [promotionChoice, setPromotionChoice] = useState(null)
  const [boardWidth, setBoardWidth] = useState(0)
  const [showHistory, setShowHistory] = useState(false)
  const [status, setStatus] = useState('playing')
  const [message, setMessage] = useState("Oq o'yinchi yuradi")

  const updateSize = useCallback(() => {
    const size = Math.min(window.innerWidth - 24, window.innerHeight - 240)
    setBoardWidth(Math.max(240, Math.min(560, size)))
  }, [])

  useEffect(() => {
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [updateSize])

  const g = gameRef.current
  const turn = g.turn()

  const setGameStatus = () => {
    const game = gameRef.current
    if (game.isCheckmate()) {
      setStatus('gameover')
      setMessage(`Shahmat! ${SIDE_LABEL[turn === 'w' ? 'b' : 'w']} rangli o'yinichi yutdi!`)
    } else if (game.isStalemate() || game.isDraw() || game.isInsufficientMaterial()) {
      setStatus('gameover')
      setMessage('Durang!')
    } else if (game.inCheck()) {
      setStatus('playing')
      setMessage(`${SIDE_LABEL[turn]} shahda!`)
    } else {
      setStatus('playing')
      setMessage(`${SIDE_LABEL[turn]} o'yinchi yuradi`)
    }
  }

  const makeMove = useCallback((from, to, promotion) => {
    const game = gameRef.current
    const move = { from, to }
    if (promotion) move.promotion = promotion
    const result = game.move(move)
    if (!result) return false
    setHistory((prev) => [...prev, { san: result.san, color: result.color }])
    setLastMove([from, to])
    setSelected(null)
    setLegalTargets([])
    setPromotionChoice(null)
    setGameStatus()
    return true
  }, [])

  const resetGame = () => {
    resetGameRef(gameRef)
    setHistory([])
    setLastMove([])
    setSelected(null)
    setLegalTargets([])
    setPromotionChoice(null)
    setGameStatus()
  }

  const undoMove = () => {
    const moved = gameRef.current.undo()
    if (!moved) return
    setHistory((prev) => prev.slice(0, -1))
    setLastMove([])
    setSelected(null)
    setLegalTargets([])
    setPromotionChoice(null)
    setGameStatus()
  }

  const onPieceDrop = useCallback((source, target, piece) => {
    if (promotionChoice) return false
    const side = piece[0]
    if ((side === 'w' && turn !== 'w') || (side === 'b' && turn !== 'b')) return false
    const isPromotion = (piece === 'wP' && target[1] === '8') || (piece === 'bP' && target[1] === '1')
    if (isPromotion) {
      setPromotionChoice({ from: source, to: target })
      return false
    }
    return makeMove(source, target)
  }, [turn, promotionChoice, makeMove])

  const onPromotionPieceSelect = useCallback((piece, from, to) => {
    return makeMove(from, to, piece)
  }, [makeMove])

  const onSquareClick = useCallback((square, piece) => {
    if (promotionChoice) return
    const game = gameRef.current
    const isOwn = piece ? (piece[0] === 'w') === (turn === 'w') : false

    if (isOwn) {
      setSelected(square)
      const targets = game
        .moves({ verbose: true })
        .filter((m) => m.from === square)
        .map((m) => m.to)
      setLegalTargets(targets)
    } else if (selected && legalTargets.includes(square)) {
      const pawnPromotes =
        (turn === 'w' && square[1] === '8') || (turn === 'b' && square[1] === '1')
      const moving = game.get(selected)
      const isPawn = moving === 'wP' || moving === 'bP'
      if (pawnPromotes && isPawn) {
        setPromotionChoice({ from: selected, to: square })
      } else {
        makeMove(selected, square)
      }
    } else {
      setSelected(null)
      setLegalTargets([])
    }
  }, [turn, selected, legalTargets, makeMove])

  const arrows = []
  if (selected && legalTargets.length) {
    legalTargets.forEach((t) => arrows.push([selected, t, '#4caf50']))
  }
  if (lastMove.length === 2) {
    arrows.push([lastMove[0], lastMove[1], '#2196f3'])
  }

  const rows = []
  for (let i = 0; i < history.length; i += 2) {
    rows.push({ n: Math.floor(i / 2) + 1, white: history[i], black: history[i + 1] })
  }

  return (
    <div className="app">
      <h1>Shaxmat — Ikki kishi</h1>
      <div className="status">{status === 'gameover' ? 'Natija:' : 'Holat:'}</div>
      <div className="msg">{message}</div>
      <div className="turn">Navbat: {SIDE_LABEL[turn]} o'yinchi</div>

      <div className="board-wrap">
        {promotionChoice && (
          <div className="promotion" role="alert">
            <span style={{ fontWeight: 700, marginRight: 8 }}>{SIDE_LABEL[turn]} — Promotionni tanlang:</span>
            {['q', 'r', 'b', 'n'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => makeMove(promotionChoice.from, promotionChoice.to, role)}
              >
                {turn === 'w' ? role.toUpperCase() : role}
              </button>
            ))}
          </div>
        )}
          <Chessboard
            ref={boardRef}
            position={g.fen()}
            boardOrientation="white"
            boardWidth={boardWidth || 400}
            pieceTheme={PIECE_THEME}
            draggable
            areArrowsAllowed={false}
            onPromotionCheck={() => false}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
            onPromotionPieceSelect={onPromotionPieceSelect}
            customArrows={arrows}
          />
      </div>

      <div className="controls">
        <button type="button" onClick={resetGame}>Yangi o'yin</button>
        <button type="button" onClick={undoMove}>Ortga (Undo)</button>
        <button type="button" onClick={resetGame}>Qayta (Restart)</button>
        <button type="button" onClick={() => setShowHistory(!showHistory)}>
          {showHistory ? 'Tarixni yopish' : 'Tarix'}
        </button>
      </div>

      {showHistory && (
        <div className="history">
          <h3>Yurishlar tarixi</h3>
          <div className="movelist">
            {rows.map((row) => (
              <>
                <span className="move white">{row.n}. {row.white ? row.white.san : ''}</span>{' '}
                {row.black && <span className="move black">{row.black.san}</span>}
                <br />
              </>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
