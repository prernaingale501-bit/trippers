import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { startPreview } from './preview.mjs';

test('Wayline demo reservations and comparison searches use separate API flows', async () => {
  const preview = await startPreview();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8_000);
    const trip = {
      id: 17, mode: 'flight', origin: 'mumbai', destination: 'delhi',
      departure_date: '2099-01-05', departure_utc: '2099-01-05T08:00:00Z',
      arrival_utc: '2099-01-05T10:00:00Z', fare_paise: 450000, available: 5,
    };
    const bookingId = '30c268e1-4ef5-4448-8fa0-16583749a152';
    const user = { id: 2, name: 'Demo Guest', email: 'guest@example.test' };
    const booking = {
      id: bookingId, status: 'reserved', total_paise: 900000,
      passengers: ['Demo Guest', 'Demo Traveller'], trip,
    };
    let reservations = 0;
    let profileDelay;
    let profileStatus = 401;
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname.slice(url.pathname.indexOf('/api/v1') + '/api/v1'.length);
      const method = request.method();
      const respond = (json, status = 200) => route.fulfill({ json, status, headers: {
        'Access-Control-Allow-Origin': '*',
      } });
      if (path === '/locations') {
        if (url.hostname.endsWith('.ngrok-free.dev')) {
          assert.equal(request.headers()['ngrok-skip-browser-warning'], '1');
        }
        return respond({ routes: [trip] });
      }
      if (path === '/trips') {
        assert.equal(url.searchParams.get('origin'), 'mumbai');
        assert.equal(url.searchParams.get('seats'), '2');
        return respond({ trips: [trip] });
      }
      if (path === '/trips/17') return respond({ trip });
      if (path === '/register') {
        assert.equal(request.postDataJSON().password_confirmation, 'demo-password');
        return respond({ user }, 201);
      }
      if (path === '/login') {
        const credentials = request.postDataJSON();
        assert.equal(credentials.email, user.email);
        if (credentials.password !== 'demo-password') return respond({ message: 'Invalid credentials' }, 401);
        return respond({ token: 'test-token', user, expires_at: '2099-01-06T08:00:00Z' });
      }
      if (path === '/me' && method === 'GET') {
        await profileDelay;
        return profileStatus === 200 ? respond(user) : respond({ message: 'Temporarily unavailable' }, profileStatus);
      }
      if (path === '/logout' && method === 'POST') return route.fulfill({
        status: 204, headers: { 'Access-Control-Allow-Origin': '*' },
      });
      if (path === '/trains/search' && method === 'POST') {
        assert.deepEqual(request.postDataJSON(), {
          origin: 'NDLS', destination: 'MMCT', quota: 'GN', match: 'station',
          departure_date: '2099-01-05',
        });
        return respond({ provider: 'RailCore', bookable: false, trains: [{
          train_name: 'Demo Express', train_number: '10001',
          from_station_code: 'NDLS', to_station_code: 'MMCT',
        }] });
      }
      if (path === '/transit/cities' && method === 'GET') {
        return respond({ cities: ['delhi', 'mumbai'] });
      }
      if (path === '/transit/search' && method === 'POST') {
        assert.deepEqual(request.postDataJSON(), {
          mode: 'bus', origin: 'delhi', destination: 'mumbai',
          departure_time: '14:30', departure_date: '2099-01-05',
        });
        return respond({ provider: 'Google Maps', bookable: false, journeys: [{
          duration: '45 min', segments: [{
            line: 'Demo bus', from: 'First stop', to: 'Last stop',
            departure: '14:30', arrival: '15:15',
          }],
        }] });
      }
      if (path === '/bookings' && method === 'POST') {
        reservations++;
        assert.deepEqual(request.postDataJSON(), { trip_id: 17, passengers: booking.passengers });
        return respond(booking, 201);
      }
      if (path === '/bookings') return respond({
        data: [{ ...trip, id: bookingId, total_paise: 900000, cancelled_at: null }],
        current_page: 1, last_page: 1,
      });
      if (path === `/bookings/${bookingId}` && method === 'DELETE') return respond({ ...booking, status: 'cancelled' });
      if (path === `/bookings/${bookingId}`) return respond(booking);
      if (path === '/flights/offers') {
        assert.deepEqual(request.postDataJSON(), {
          origin: 'BOM', destination: 'DEL', adults: 2, departure_date: '2099-01-05',
        });
        return respond({ provider: 'FlightAPI', bookable: false, offers: [{
          airlines: ['Demo Airline'], stops: 0, amount: 2500, currency: 'INR',
          departure: '08:00', arrival: '10:00',
        }] });
      }
      throw new Error(`Unexpected API request ${method} ${path}`);
    });

    await page.goto(preview.url);
    const homepageBooking = page.locator('#booking');
    await homepageBooking.getByLabel('Departure', { exact: true }).fill('2099-01-05');
    await homepageBooking.getByLabel('Travellers', { exact: true }).selectOption('2');
    await homepageBooking.getByRole('button', { name: 'Search Flights', exact: true }).click();
    const searchResults = page.getByRole('dialog', { name: 'Search results' });
    await searchResults.getByText('₹4,500.00 per traveller · 5 seats available').waitFor();
    await searchResults.getByRole('link', { name: 'Select trip' }).click();
    await page.getByRole('heading', { name: 'Reserve mumbai → delhi' }).waitFor();
    await page.getByText('₹9,000.00 total · 5 seats available').waitFor();
    await page.getByRole('combobox', { name: 'Origin', exact: true }).selectOption('mumbai');
    await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('delhi');
    await page.getByLabel('Departure date').fill('2099-01-05');
    await page.getByLabel('Seats').fill('2');
    await page.getByRole('button', { name: 'Search trips' }).click();
    await page.getByText('₹4,500.00 per passenger · 5 seats').waitFor();
    await page.getByRole('button', { name: 'Select trip' }).click();
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByLabel('Name', { exact: true }).fill(user.name);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('demo-password');
    await page.getByLabel('Confirm password').fill('demo-password');
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await page.getByText('Account created. Sign in to continue.').waitFor();
    await page.getByLabel('Password', { exact: true }).fill('demo-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByLabel('Passenger 1').fill(booking.passengers[0]);
    await page.getByLabel('Passenger 2').fill(booking.passengers[1]);
    await page.getByRole('button', { name: 'Confirm demo reservation' }).click();
    await page.getByText(`Reference ${bookingId}`).waitFor();
    assert.equal(reservations, 1);
    await page.getByRole('button', { name: 'Refresh bookings' }).click();
    await page.getByRole('button', { name: 'View booking' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Cancel reservation' }).click();
    await page.getByText('Reservation cancelled.').waitFor();

    await page.getByRole('button', { name: 'Compare providers' }).click();
    await page.getByLabel('Origin airport code').fill('bom');
    await page.getByLabel('Destination airport code').fill('del');
    await page.getByLabel('Adults').fill('2');
    await page.getByLabel('Departure date').fill('2099-01-05');
    await page.getByRole('button', { name: 'Search provider' }).click();
    await page.getByText('INR 2500').waitFor();
    assert.equal(await page.getByRole('button', { name: /reserve|reservation/ }).count(), 0);

    const searchType = page.getByRole('combobox', { name: 'Search type' });
    await searchType.selectOption('train');
    await page.getByLabel('Origin station code').fill('ndls');
    await page.getByLabel('Destination station code').fill('mmct');
    await page.getByLabel('Departure date').fill('2099-01-05');
    await page.getByRole('button', { name: 'Search provider' }).click();
    await page.getByText('Demo Express · 10001').waitFor();

    await searchType.selectOption('transit');
    await page.getByRole('combobox', { name: 'Origin city' }).selectOption('delhi');
    await page.getByRole('combobox', { name: 'Destination city' }).selectOption('mumbai');
    await page.getByLabel('Departure time (IST)').fill('14:30');
    await page.getByLabel('Departure date').fill('2099-01-05');
    await page.getByRole('button', { name: 'Search provider' }).click();
    await page.getByText(/Demo bus · First stop/).waitFor();

    const profile = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith('/api/v1/me'));
    profileStatus = 200;
    await page.reload();
    assert.equal((await profile).status(), 200);
    await page.getByRole('button', { name: 'Sign out Demo Guest' }).click();
    await page.getByText('Signed out.').waitFor();
    await page.getByRole('button', { name: 'My bookings' }).click();
    await page.getByRole('heading', { name: 'Sign in' }).waitFor();

    profileStatus = 401;
    await page.getByRole('link', { name: /TripVerse home/ }).click();
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    const account = page.getByRole('dialog', { name: 'Sign in to TripVerse' });
    await account.getByLabel('Email address').fill(user.email);
    const password = account.getByLabel('Password', { exact: true });
    await password.fill('wrong-password');
    await account.getByRole('button', { name: 'Show password' }).click();
    assert.equal(await password.getAttribute('type'), 'text');
    await account.getByRole('button', { name: 'Hide password' }).click();
    assert.equal(await password.getAttribute('type'), 'password');
    await account.getByRole('button', { name: 'Sign in', exact: true }).click();
    await account.getByRole('alert').getByText(/did not match/).waitFor();
    await password.fill('demo-password');
    await account.getByRole('button', { name: 'Sign in', exact: true }).click();
    let completeProfile;
    profileDelay = new Promise((resolve) => { completeProfile = resolve; });
    profileStatus = 503;
    await page.getByRole('link', { name: 'Manage bookings' }).click();
    await page.getByText('Checking your session…').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Sign in or register' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'My bookings', exact: true }).isEnabled(), false);
    completeProfile();
    await page.getByRole('button', { name: 'Sign in or register' }).waitFor();
    await page.getByRole('alert').getByText(/could not be reached|unavailable|temporarily/i).waitFor();
  } finally {
    await browser.close();
    preview.server.close();
  }
});
