import { useEffect, useState } from "react";
import "./Home.css";

const API_KEY = import.meta.env.VITE_WEATHER_API_KEY;

const getSky = ({ condition, is_day }) => {
  const text = condition.text.toLowerCase();
  if (/snow|blizzard|ice|sleet/.test(text)) return "snowy";
  if (/rain|drizzle|shower|thunder/.test(text)) return "rainy";
  if (!is_day) return "night";
  return /sunny|clear/.test(text) ? "sunny" : "cloudy";
};

const fallback = {
  sunny: "#1976d2",
  cloudy: "#607d8b",
  rainy: "#37535f",
  snowy: "#6d8ca3",
  night: "#14213d",
};

const Wave = ({ hours, unit, selected, onSelect }) => {
  const temps = hours.map((h) => h[`temp_${unit}`]);
  const min = Math.min(...temps);
  const range = Math.max(...temps) - min || 1;
  const points = temps.map((t, i) => [
    50 + i * 100,
    95 - ((t - min) / range) * 55,
  ]);
  const path = points.reduce((d, [x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = points[i - 1];
    return `${d} C${px + 50},${py} ${x - 50},${y} ${x},${y}`;
  }, "");

  return (
    <div className="wave">
      <svg
        viewBox="0 0 800 140"
        role="img"
        aria-label="Temperature for the coming hours"
      >
        <path
          className="line"
          pathLength="1"
          d={path}
          fill="none"
          stroke="#ffd54f"
          strokeWidth="3"
        />
        {points.map(([x, y], i) => (
          <g
            key={hours[i].time_epoch}
            className="point"
            fill="#fff"
            textAnchor="middle"
            role="button"
            tabIndex="0"
            aria-label={`Show weather at ${hours[i].time.slice(11)}`}
            onClick={() => onSelect(i)}
            onKeyDown={(e) => e.key === "Enter" && onSelect(i)}
          >
            <rect x={x - 45} y="0" width="90" height="140" fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={selected === i ? 9 : 5}
              fill={selected === i ? "#ffd54f" : "#fff"}
            />
            <text x={x} y={y - 14} fontSize="18">
              {Math.round(temps[i])}°
            </text>
            <text x={x} y="130" fontSize="14" opacity="0.8">
              {hours[i].time.slice(11)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

const Home = () => {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("28.61,77.21");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [unit, setUnit] = useState("c");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await fetch(
          `https://api.weatherapi.com/v1/forecast.json?days=3&key=${API_KEY}&q=${encodeURIComponent(city)}`,
        );
        const json = await res.json();
        if (!res.ok)
          throw new Error(json.error?.message || "Could not get weather");
        if (!ignore) {
          setData(json);
          setError("");
        }
      } catch (err) {
        if (!ignore) setError(err.message);
      }
    };
    load();
    return () => {
      ignore = true;
    };
  }, [city]);

  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    const text = query.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (text.length < 3) return setSuggestions([]);
      try {
        const res = await fetch(
          `https://api.weatherapi.com/v1/search.json?key=${API_KEY}&q=${encodeURIComponent(text)}`,
          { signal: controller.signal },
        );
        setSuggestions(res.ok ? await res.json() : []);
      } catch {
        // ignore cancelled or failed suggestion requests
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const pick = (place) => {
    setCity(`id:${place.id}`);
    setSelected(null);
    setQuery("");
    setSuggestions([]);
  };

  const search = (e) => {
    e.preventDefault();
    if (query.trim()) {
      setCity(query.trim());
      setSelected(null);
      setQuery("");
      setSuggestions([]);
    }
  };

  const useMyLocation = () => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCity(`${coords.latitude},${coords.longitude}`);
        setSelected(null);
      },
      () => setError("Could not get your location"),
    );
  };

  const hours = data
    ? data.forecast.forecastday
        .flatMap((d) => d.hour)
        .filter((h) => h.time_epoch > data.location.localtime_epoch - 3600)
        .filter((_, i) => i % 3 === 0)
        .slice(0, 8)
    : [];

  const now = data && (hours[selected] ?? data.current);
  const sky = now ? getSky(now) : "cloudy";
  const deg = (key) => Math.round(now[`${key}_${unit}`]);

  return (
    <main
      className="app"
      style={{
        backgroundColor: fallback[sky],
        backgroundImage: `linear-gradient(#0003, #0009), url(/${sky}.jpg)`,
      }}
    >
      <nav className="nav">
        <strong>☁ Mausam</strong>
        <span className="date">
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
        <div className="tools">
          <button
            type="button"
            onClick={() => setUnit(unit === "c" ? "f" : "c")}
          >
            Switch to °{unit === "c" ? "F" : "C"}
          </button>
          <button type="button" onClick={useMyLocation}>
            📍 My location
          </button>
        </div>
        <form onSubmit={search}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="City, country"
            aria-label="City"
            autoComplete="off"
          />
          <button>Search</button>
          {query.trim().length >= 3 && suggestions.length > 0 && (
            <ul className="suggestions">
              {suggestions.map((place) => (
                <li key={place.id}>
                  <button type="button" onClick={() => pick(place)}>
                    {place.name}, {place.region && `${place.region}, `}
                    {place.country}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
      </nav>

      {error && (
        <p className="message" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p className="message">Loading...</p>}

      {data && (
        <section className="report" key={data.location.name}>
          <p>
            {data.location.name}, {data.location.country}
          </p>
          <p className="temp" key={`${selected}${unit}`}>
            {deg("temp")}°
          </p>
          <h1>{now.condition.text}</h1>
          {hours[selected] && (
            <button className="back" onClick={() => setSelected(null)}>
              Showing {now.time.slice(11)} · Back to now
            </button>
          )}
          <dl>
            <div>
              <dt>Feels like</dt>
              <dd>
                {deg("feelslike")}°{unit.toUpperCase()}
              </dd>
            </div>
            <div>
              <dt>Humidity</dt>
              <dd>{now.humidity}%</dd>
            </div>
            <div>
              <dt>Wind</dt>
              <dd>{now.wind_kph} km/h</dd>
            </div>
            <div>
              <dt>UV index</dt>
              <dd>{now.uv}</dd>
            </div>
          </dl>
          <Wave
            hours={hours}
            unit={unit}
            selected={selected}
            onSelect={setSelected}
          />
          <small>
            Data from <a href="https://www.weatherapi.com/">WeatherAPI.com</a>
          </small>
        </section>
      )}
    </main>
  );
};

export default Home;
