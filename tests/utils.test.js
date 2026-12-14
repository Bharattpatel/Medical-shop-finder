import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ALL_INDIAN_STATES_AND_UTS,
  INDIAN_STATES,
  INDIAN_UNION_TERRITORIES,
} from '../src/data/indianStates.js'
import {
  calculateBearingDegrees,
  formatApproxDistance,
  getCardinalDirection,
  getGoogleMapsDirectionsUrl,
  haversineDistanceKm,
} from '../src/utils/distance.js'
import { evaluateOpeningHours } from '../src/utils/openingHours.js'
import {
  buildOverpassAreaId,
  normalizeOsmElement,
  processOverpassElements,
} from '../src/utils/overpass.js'

test('haversineDistanceKm computes accurate straight-line distance', () => {
  // Approx 1 degree of latitude is ~111.19 km
  const km = haversineDistanceKm(0, 0, 1, 0)
  assert.ok(km > 111 && km < 111.5, `expected ~111.2 km, got ${km}`)
  assert.equal(haversineDistanceKm(12.9716, 77.5946, 12.9716, 77.5946), 0)
})

test('formatApproxDistance labels approximate meters and km', () => {
  assert.equal(formatApproxDistance(0.342), '~340 m')
  assert.equal(formatApproxDistance(2.46), '~2.5 km')
  assert.equal(formatApproxDistance(12.3), '~12 km')
})

test('getGoogleMapsDirectionsUrl builds API-key-free Google Maps URL', () => {
  const url = getGoogleMapsDirectionsUrl(12.9716, 77.5946)
  assert.equal(url, 'https://www.google.com/maps/dir/?api=1&destination=12.9716%2C77.5946')
})

test('evaluateOpeningHours handles missing, 24/7, weekday rules, and overnight hours', () => {
  const missing = evaluateOpeningHours(null)
  assert.equal(missing.supported, false)
  assert.equal(missing.status, 'unknown')

  const alwaysOpen = evaluateOpeningHours('24/7')
  assert.equal(alwaysOpen.supported, true)
  assert.equal(alwaysOpen.is247, true)
  assert.equal(alwaysOpen.status, 'open')

  // Wednesday 2026-12-09 10:30 local time
  const wedMorning = new Date(2026, 11, 9, 10, 30)
  const weekdayOpen = evaluateOpeningHours('Mo-Fr 09:00-18:00; Sa 09:00-13:00; Su off', wedMorning)
  assert.equal(weekdayOpen.supported, true)
  assert.equal(weekdayOpen.status, 'open')

  // Sunday 2026-12-13 10:30 local time
  const sunMorning = new Date(2026, 11, 13, 10, 30)
  const sundayClosed = evaluateOpeningHours('Mo-Fr 09:00-18:00; Sa 09:00-13:00; Su off', sunMorning)
  assert.equal(sundayClosed.supported, true)
  assert.equal(sundayClosed.status, 'closed')

  // Overnight spillover: Saturday 01:00 from Fr 20:00-02:00
  const satNight = new Date(2026, 11, 12, 1, 0)
  const overnight = evaluateOpeningHours('Mo-Su 20:00-02:00', satNight)
  assert.equal(overnight.supported, true)
  assert.equal(overnight.status, 'open')

  // Unsupported complex selector should return supported: false rather than guessing
  const complex = evaluateOpeningHours('sunrise-sunset')
  assert.equal(complex.supported, false)
  assert.equal(complex.status, 'unknown')
})

test('normalizeOsmElement & processOverpassElements handle nodes, ways, relations and deduplicate', () => {
  const centerLat = 12.9716
  const centerLng = 77.5946

  const elements = [
    {
      type: 'node',
      id: 101,
      lat: 12.972,
      lon: 77.595,
      tags: { amenity: 'pharmacy', name: 'Node Pharmacy', phone: '+91 80 1234 5678' },
    },
    {
      type: 'way',
      id: 202,
      center: { lat: 12.975, lon: 77.598 },
      tags: { shop: 'chemist', 'addr:street': 'MG Road', 'addr:city': 'Bengaluru' },
    },
    {
      type: 'relation',
      id: 303,
      center: { lat: 12.9717, lon: 77.5947 },
      tags: { amenity: 'pharmacy', name: 'Relation Pharmacy', opening_hours: '24/7' },
    },
    // Duplicate of node 101
    {
      type: 'node',
      id: 101,
      lat: 12.972,
      lon: 77.595,
      tags: { amenity: 'pharmacy', shop: 'chemist', name: 'Node Pharmacy' },
    },
    // Far outside 5 km radius
    {
      type: 'node',
      id: 404,
      lat: 13.5,
      lon: 78.0,
      tags: { amenity: 'pharmacy', name: 'Far Away Pharmacy' },
    },
  ]

  const processed = processOverpassElements(elements, centerLat, centerLng, 5)
  assert.equal(processed.length, 3)
  assert.equal(processed[0].id, 'relation:303') // nearest first
  assert.equal(processed[1].id, 'node:101')
  assert.equal(processed[2].id, 'way:202')
  assert.equal(processed[2].name, null) // never fabricated
  assert.equal(processed[2].address, 'MG Road, Bengaluru')

  const missingCoords = normalizeOsmElement({ type: 'way', id: 999, tags: {} }, centerLat, centerLng)
  assert.equal(missingCoords, null)

  const hospitalEl = normalizeOsmElement(
    {
      type: 'way',
      id: 505,
      center: { lat: 12.98, lon: 77.6 },
      tags: { amenity: 'hospital', name: 'City General Hospital' },
    },
    centerLat,
    centerLng,
  )
  assert.equal(hospitalEl.category, 'Hospital')
})

test('calculateBearingDegrees and getCardinalDirection compute compass headings', () => {
  // Due North (0° / N)
  const north = calculateBearingDegrees(12.0, 77.0, 13.0, 77.0)
  assert.ok(north < 1 || north > 359)
  assert.equal(getCardinalDirection(north).short, 'N')

  // Due East (~90° / E)
  const east = calculateBearingDegrees(0, 0, 0, 1)
  assert.ok(Math.abs(east - 90) < 0.5)
  assert.equal(getCardinalDirection(east).short, 'E')

  // Due South (~180° / S)
  const south = calculateBearingDegrees(13.0, 77.0, 12.0, 77.0)
  assert.ok(Math.abs(south - 180) < 0.5)
  assert.equal(getCardinalDirection(south).short, 'S')

  // Due West (~270° / W)
  const west = calculateBearingDegrees(0, 1, 0, 0)
  assert.ok(Math.abs(west - 270) < 0.5)
  assert.equal(getCardinalDirection(west).short, 'W')
})

test('buildOverpassAreaId maps OSM relation and way IDs accurately', () => {
  assert.equal(buildOverpassAreaId('relation', 1953590), 3601953590)
  assert.equal(buildOverpassAreaId('way', 12345), 2400012345)
  assert.equal(buildOverpassAreaId('node', 999), null)
})

test('indianStates includes all 28 states and 8 union territories', () => {
  assert.equal(INDIAN_STATES.length, 28)
  assert.equal(INDIAN_UNION_TERRITORIES.length, 8)
  assert.equal(ALL_INDIAN_STATES_AND_UTS.length, 36)
})
