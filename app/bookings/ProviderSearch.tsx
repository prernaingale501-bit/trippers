import { useState, type FormEvent } from 'react';
import { fetchTransitCities, searchComparison, type ComparisonProvider, type ComparisonResult } from '../../lib/providers/comparison';

export default function ProviderSearch({ busy, run }: {
  busy: boolean;
  run: (action: () => Promise<void>, protectedRequest?: boolean) => Promise<void>;
}) {
  const [provider, setProvider] = useState<ComparisonProvider>('flight');
  const [cities, setCities] = useState<string[]>([]);
  const [results, setResults] = useState<ComparisonResult | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      setResults(null);
      setResults(await searchComparison(provider, fields));
    }, true);
  }

  return <>
    <form className="wayline-card wayline-form" onSubmit={submit}>
      <h2>Compare providers</h2>
      <p>Use these results for price comparison or journey planning.</p>
      <label>Search type<select value={provider} disabled={busy} onChange={(event) => {
        const next = event.target.value as ComparisonProvider;
        setProvider(next);
        setResults(null);
        if (next === 'transit' && !cities.length) void run(async () => {
          setCities(await fetchTransitCities());
        }, true);
      }}>
        <option value="flight">Flight prices</option>
        <option value="train">Train schedules</option>
        <option value="transit">Public transit directions</option>
      </select></label>
      <div className="wayline-form" key={provider}>
        {provider === 'transit' ? <>
          <label>Mode<select name="mode"><option value="bus">Bus</option><option value="train">Train</option></select></label>
          {['origin', 'destination'].map((field) => (
            <label key={field}>{field === 'origin' ? 'Origin city' : 'Destination city'}<select name={field} required defaultValue="">
              <option value="">Choose a city</option>
              {cities.map((city) => <option key={city}>{city}</option>)}
            </select></label>
          ))}
          <label>Departure time (IST)<input name="departure_time" type="time" required /></label>
        </> : <>
          <label>{provider === 'flight' ? 'Origin airport code' : 'Origin station code'}<input name="origin" required placeholder={provider === 'flight' ? 'DEL' : 'NDLS'} pattern={provider === 'flight' ? '[A-Za-z]{3}' : '[A-Za-z0-9]{2,5}'} /></label>
          <label>{provider === 'flight' ? 'Destination airport code' : 'Destination station code'}<input name="destination" required placeholder={provider === 'flight' ? 'BOM' : 'MMCT'} pattern={provider === 'flight' ? '[A-Za-z]{3}' : '[A-Za-z0-9]{2,5}'} /></label>
        </>}
        {provider === 'flight' && <label>Adults<input name="adults" type="number" min={1} max={6} defaultValue={1} required /></label>}
        {provider === 'train' && <>
          <label>Quota<select name="quota"><option value="GN">General</option><option value="TQ">Tatkal</option></select></label>
          <label>Match<select name="match"><option value="station">Exact stations</option><option value="city">Stations in the same cities</option></select></label>
        </>}
        <label>Departure date<input required name="departure_date" type="date" /></label>
      </div>
      <button className="primary" disabled={busy || (provider === 'transit' && !cities.length)}>Search provider</button>
    </form>
    {results && <section className="wayline-card">
      <h3>{results.provider} results</h3>
      {results.searchedAt && <p>Price checked {new Date(results.searchedAt).toLocaleString()}</p>}
      {results.items.length === 0 && <p>No matches for this search.</p>}
      {results.items.map((item, index) => <article className="result-row" key={index}>
        <div><strong>{item.title}</strong>
          {item.details.map((detail, detailIndex) => <p key={detailIndex}>{detail}</p>)}</div>
        {item.price && <strong>{item.price.currency} {item.price.amount}</strong>}
      </article>)}
    </section>}
  </>;
}
