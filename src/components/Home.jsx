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

const Icon = ({ code }) => {
  const clear = code <= 1;
  const partly = code === 2;
  const fog = code === 45 || code === 48;
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const storm = code >= 95;
  const rain = code >= 51 && !snow && !storm;

  return (
    <svg
      className="wicon"
      viewBox="0 0 48 48"
      aria-hidden="true"
      strokeLinecap="round"
    >
      {(clear || partly) && (
        <g
          transform={partly ? "translate(-7 -8) scale(0.85)" : ""}
          stroke="#ffd54f"
          strokeWidth="3"
        >
          <circle cx="24" cy="24" r="8" fill="#ffd54f" />
          <path d="M24 6v5M24 37v5M6 24h5M37 24h5M11 11l4 4M33 33l4 4M11 37l4-4M33 15l4-4" />
        </g>
      )}
      {!clear && (
        <path
          d="M14 33a7 7 0 0 1 0-14 11 11 0 0 1 21 2 6 6 0 0 1-1 12z"
          fill="#fff"
        />
      )}
      {rain && (
        <path
          d="M17 37l-2 6M25 37l-2 6M33 37l-2 6"
          stroke="#64b5f6"
          strokeWidth="3"
        />
      )}
      {snow && (
        <path d="M16 39h.1M24 43h.1M32 39h.1" stroke="#fff" strokeWidth="5" />
      )}
      {storm && <path d="M26 30l-7 9h6l-3 8 10-11h-6l3-6z" fill="#ffd54f" />}
      {fog && <path d="M11 38h26M16 44h20" stroke="#cfd8dc" strokeWidth="3" />}
    </svg>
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

  const [showDays, setShowDays] = useState(false);
  const [forecast, setForecast] = useState(null);
  const lat = data?.location.lat;
  const lon = data?.location.lon;
  const place = `${lat},${lon}`;

  useEffect(() => {
    if (lat === undefined) return;
    const controller = new AbortController();
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=10&timezone=auto`,
      { signal: controller.signal },
    )
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error("Failed")),
      )
      .then((json) =>
        setForecast({ place: `${lat},${lon}`, daily: json.daily }),
      )
      .catch((err) => {
        if (err.name !== "AbortError")
          setForecast({ place: `${lat},${lon}`, daily: null });
      });
    return () => controller.abort();
  }, [lat, lon]);

  const daily = forecast?.place === place ? forecast.daily : undefined;
  const toUnit = (c) => Math.round(unit === "c" ? c : (c * 9) / 5 + 32);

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
          <div className="tabs">
            <button
              className={showDays ? "" : "active"}
              onClick={() => setShowDays(false)}
            >
              Today
            </button>
            <button
              className={showDays ? "active" : ""}
              onClick={() => setShowDays(true)}
            >
              10 days
            </button>
          </div>
          <div className="slider">
            <div className={`track ${showDays ? "next" : ""}`}>
              <div className="panel">
                <Wave
                  hours={hours}
                  unit={unit}
                  selected={selected}
                  onSelect={setSelected}
                />
              </div>
              <div className="panel">
                {daily ? (
                  <ul className="ten">
                    {daily.time.map((date, i) => (
                      <li key={date}>
                        <span>
                          {i === 0
                            ? "Today"
                            : new Date(`${date}T00:00`).toLocaleDateString(
                                "en-IN",
                                { weekday: "short" },
                              )}
                        </span>
                        <Icon code={daily.weather_code[i]} />
                        <strong>{toUnit(daily.temperature_2m_max[i])}°</strong>
                        <span className="low">
                          {toUnit(daily.temperature_2m_min[i])}°
                        </span>
                        <small>
                          💧{daily.precipitation_probability_max[i] ?? 0}%
                        </small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {daily === null
                      ? "Could not load the 10-day forecast"
                      : "Loading..."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
      <footer className="credit">
        <a href="https://www.weatherapi.com/">WeatherAPI.com</a> ·{" "}
        <a href="https://open-meteo.com/">Open-Meteo</a>
      </footer>
    </main>
  );
};

export default Home;
