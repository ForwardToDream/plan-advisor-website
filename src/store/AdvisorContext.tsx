import React, { createContext, useContext, useMemo, useReducer } from 'react';
import { EvaluatedPlan } from '../types/advisor';
import { evaluateAdvisorPlan } from '../services/smartSolver';
import {
  AdvisorAction,
  advisorReducer,
  AdvisorState,
  loadInitialState,
} from './advisorReducer';
import { useCloudSyncEngine } from './useCloudSyncEngine';

interface AdvisorContextValue {
  state: AdvisorState;
  evaluated: EvaluatedPlan;
  dispatch: React.Dispatch<AdvisorAction>;
  syncCloudNow: () => Promise<void>;
}

const AdvisorContext = createContext<AdvisorContextValue | null>(null);

export const AdvisorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(advisorReducer, undefined, loadInitialState);
  const syncCloudNow = useCloudSyncEngine(state, dispatch);
  const evaluated = useMemo(() => evaluateAdvisorPlan(state.plan), [state.plan]);

  return (
    <AdvisorContext.Provider value={{ state, evaluated, dispatch, syncCloudNow }}>
      {children}
    </AdvisorContext.Provider>
  );
};

export function useAdvisor() {
  const ctx = useContext(AdvisorContext);
  if (!ctx) throw new Error('useAdvisor must be used inside AdvisorProvider');
  return ctx;
}
