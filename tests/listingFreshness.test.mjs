import { test } from "node:test";
import assert from "node:assert/strict";
import {
  listingFreshness, isPubliclyVisible, sortFreshFirst,
  expiresAtForCategory, freshnessGroup, LEGACY_RELANCE_ANCHOR,
} from "../src/lib/listingFreshness.ts";

const now = new Date("2026-12-23T12:00:00Z");
const inDays = (d) => new Date(now.getTime() + d * 86400000).toISOString();

test("mapping catégories, accents et slugs", () => {
  assert.equal(freshnessGroup("Véhicules"), "vehicules");
  assert.equal(freshnessGroup("vehicules"), "vehicules");
  assert.equal(freshnessGroup("Services"), "perissable");
  assert.equal(freshnessGroup("Électronique"), "biens");
  assert.equal(freshnessGroup("Maison & Jardin"), "biens");
  assert.equal(freshnessGroup(undefined), "biens");
});

test("fraîche, non fraîche, retrait absolu en amorçage", () => {
  const fresh = { status: "active", category: "Électronique", expires_at: inDays(182) };
  assert.equal(listingFreshness(fresh, now).state, "fresh");
  const stale = { status: "active", category: "Électronique", expires_at: inDays(30) };
  assert.equal(listingFreshness(stale, now).state, "stale");
  assert.equal(isPubliclyVisible(stale, now), true);
  const removed = { status: "active", category: "Électronique", expires_at: inDays(-1) };
  assert.equal(listingFreshness(removed, now).state, "removed");
  assert.equal(isPubliclyVisible(removed, now), false);
});

test("legacy : non fraîche, visible, pas promouvable, retrait ancre + durée", () => {
  const legacy = { status: "active", category: "Services", expires_at: null, featured: true };
  const f = listingFreshness(legacy, now);
  assert.equal(f.state, "stale");
  assert.equal(f.promotable, false);
  assert.equal(isPubliclyVisible(legacy, now), true);
  assert.equal(f.removalAt, new Date(new Date(LEGACY_RELANCE_ANCHOR).getTime() + 90 * 86400000).toISOString());
});

test("régime actif : expiration dure à la fenêtre de fraîcheur", () => {
  const stale = { status: "active", category: "Services", expires_at: inDays(60) };
  assert.equal(listingFreshness(stale, now, "amorcage").state, "stale");
  assert.equal(listingFreshness(stale, now, "actif").state, "removed");
});

test("renouvellement : expires_at recalculé repasse en fraîche", () => {
  const renewed = { status: "active", category: "Véhicules", expires_at: expiresAtForCategory("Véhicules", now) };
  assert.equal(listingFreshness(renewed, now).state, "fresh");
  assert.equal(expiresAtForCategory("Services", now), inDays(90));
});

test("tri fraîches d'abord, stable", () => {
  const a = { id: "a", status: "active", category: "Services", expires_at: null };
  const b = { id: "b", status: "active", category: "Services", expires_at: inDays(90) };
  const c = { id: "c", status: "active", category: "Services", expires_at: inDays(10) };
  assert.deepEqual(sortFreshFirst([a, b, c], now).map((l) => l.id), ["b", "a", "c"]);
});
