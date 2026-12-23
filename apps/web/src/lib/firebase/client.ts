"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import firebaseAppletConfig from "../../../../../firebase-applet-config.json";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;

export function getFirebaseAuth(): Auth {
  if (typeof window === "undefined") {
    throw new Error("Firebase Authentication can only be initialized in a browser.");
  }
  if (auth) return auth;

  const config = {
    apiKey: firebaseAppletConfig.apiKey,
    authDomain: firebaseAppletConfig.authDomain,
    projectId: firebaseAppletConfig.projectId,
    storageBucket: firebaseAppletConfig.storageBucket,
    messagingSenderId: firebaseAppletConfig.messagingSenderId,
    appId: firebaseAppletConfig.appId,
  };

  app = getApps().length ? getApp() : initializeApp(config);
  try {
    // Memory-only persistence keeps ID tokens out of localStorage/sessionStorage.
    // Omit popupRedirectResolver here so Firebase doesn't block initial auth state on a cross-origin iframe.
    auth = initializeAuth(app, {
      persistence: inMemoryPersistence,
    });
  } catch (error) {
    if ((error as { code?: string }).code !== "auth/already-initialized") throw error;
    auth = getAuth(app);
  }
  return auth;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseAppletConfig.apiKey &&
      firebaseAppletConfig.authDomain &&
      firebaseAppletConfig.projectId &&
      firebaseAppletConfig.appId,
  );
}

export function getFirebaseProjectId(): string {
  return firebaseAppletConfig.projectId;
}
