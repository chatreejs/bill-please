import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { createMigrate, persistReducer, persistStore } from 'redux-persist';
import storage from 'redux-persist/es/storage';

import { appReducer, billReducer, settlementReducer } from '@slices';
import { migrations } from './migrations';

const persistConfig = {
  key: 'bp-store',
  version: 2,
  storage,
  migrate: createMigrate(migrations),
};

const rootReducer = combineReducers({
  bill: billReducer,
  app: appReducer,
  // A store saved before Net Settlement has no `settlement` key, and the
  // default reconciler then keeps this slice's initial state, so it needs no
  // migration
  settlement: settlementReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  devTools: process.env.NODE_ENV !== 'production',
});

export const persistor = persistStore(store);

// Type definitions for the root state and dispatch function
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
