import { useReducer, useState } from 'react';
import { createMatch, reducer } from './engine';
import { Game } from './ui/Game';
import { Rules } from './ui/Rules';
import { personaNames } from './ui/personas';
import { StartScreen } from './ui/StartScreen';

type Screen = 'start' | 'rules' | 'game';

const newSeed = () => Math.floor(Math.random() * 2 ** 31) + 1;

export default function App() {
  const [screen, setScreen] = useState<Screen>('start');
  const [bots, setBots] = useState(1);
  const [easyMode, setEasyMode] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [state, dispatch] = useReducer(reducer, undefined, () => createMatch(1, newSeed(), personaNames(2)));

  const startMatch = () => {
    dispatch({ type: 'NEW_MATCH', bots, seed: newSeed(), names: personaNames(bots + 1) });
    setScreen('game');
  };

  if (screen === 'start') {
    return (
      <StartScreen
        bots={bots}
        easyMode={easyMode}
        onBots={setBots}
        onEasyMode={setEasyMode}
        onContinue={() => setScreen('rules')}
      />
    );
  }

  if (screen === 'rules') {
    return <Rules onClose={startMatch} closeLabel="Got it — start game" />;
  }

  return (
    <>
      <Game
        state={state}
        dispatch={dispatch}
        easyMode={easyMode}
        paused={showRules}
        onRules={() => setShowRules(true)}
        onQuit={() => setScreen('start')}
        onPlayAgain={() => dispatch({ type: 'NEW_MATCH', bots, seed: newSeed(), names: personaNames(bots + 1) })}
      />
      {showRules && <Rules overlay onClose={() => setShowRules(false)} closeLabel="Back to the game" />}
    </>
  );
}
