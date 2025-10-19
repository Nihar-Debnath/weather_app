import React, { useEffect, useState } from "react";

const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY || "YOUR_OPENWEATHER_API_KEY";

export default function WeatherApp() {
  const [city, setCity] = useState("");
  const [submittedCity, setSubmittedCity] = useState(""); 
  const [weather, setWeather] = useState(null); 
  const [forecast, setForecast] = useState(null); 
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [usingLocation, setUsingLocation] = useState(false);


  useEffect(() => {
    if (!submittedCity) return;

    const controller = new AbortController();
    (async () => {
      setError("");
      setLoading(true);
      setWeather(null);
      setForecast(null);
      try {
       
        const wRes = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
            submittedCity
          )}&units=metric&appid=${API_KEY}`,
          { signal: controller.signal }
        );
        if (!wRes.ok) throw new Error("City not found");
        const wData = await wRes.json();
        setWeather(wData);

       
        const fRes = await fetch(
          `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
            submittedCity
          )}&units=metric&appid=${API_KEY}`,
          { signal: controller.signal }
        );
        if (!fRes.ok) throw new Error("Forecast not available");
        const fData = await fRes.json();
        setForecast(reduceForecastToFiveDays(fData));
      } catch (e) {
        if (e.name !== "AbortError") setError(e.message || "Something went wrong");
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [submittedCity]);

  
  function reduceForecastToFiveDays(forecastData) {
    if (!forecastData || !forecastData.list) return null;
    const list = forecastData.list;
    
    const byDay = {};
    for (const item of list) {
      const date = item.dt_txt.split(" ")[0];
      const time = item.dt_txt.split(" ")[1];
      if (!byDay[date]) byDay[date] = [];
      byDay[date].push(item);
    }
    const keys = Object.keys(byDay).slice(0, 6); 
    const result = [];
    for (const k of keys) {
      
      const midday = byDay[k].find((it) => it.dt_txt.includes("12:00:00"));
      if (midday) result.push(midday);
      else {
        const arr = byDay[k];
        result.push(arr[Math.floor(arr.length / 2)]);
      }
      if (result.length === 5) break;
    }
    return result;
  }

  
  async function fetchByCoords(lat, lon) {
    setError("");
    setLoading(true);
    setWeather(null);
    setForecast(null);
    try {
      const wRes = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`
      );
      if (!wRes.ok) throw new Error("Location weather not available");
      const wData = await wRes.json();
      setWeather(wData);

      const fRes = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`
      );
      if (!fRes.ok) throw new Error("Location forecast not available");
      const fData = await fRes.json();
      setForecast(reduceForecastToFiveDays(fData));
    } catch (e) {
      setError(e.message || "Unable to fetch location weather");
    } finally {
      setLoading(false);
      setUsingLocation(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = city.trim();
    if (!trimmed) {
      setError("Please enter a city name");
      return;
    }
    setSubmittedCity(trimmed);
  }

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation not supported by your browser");
      return;
    }
    setUsingLocation(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setUsingLocation(false);
        setError("Unable to get location: " + err.message);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }

  
  function formatDate(dt_txt) {
    const d = new Date(dt_txt);
    return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  }

  return (
    <div className="wa-page">
      <div className="wa-card">
        <h1 className="wa-title">Weather</h1>

        <form className="wa-form" onSubmit={handleSubmit}>
          <input
            className="wa-input"
            placeholder="Enter city (e.g., London)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="City"
          />
          <button className="wa-btn" type="submit" disabled={loading}>
            Search
          </button>
          <button
            className="wa-btn wa-btn-ghost"
            type="button"
            onClick={handleUseLocation}
            disabled={loading || usingLocation}
            title="Use your current location"
          >
            {usingLocation ? "Locating..." : "Use Current Location"}
          </button>
        </form>

        {loading && (
          <div className="wa-loading" role="status" aria-live="polite">
            <div className="spinner" />
            <div className="loading-text">Fetching weather...</div>
          </div>
        )}

        {error && (
          <div className="wa-error" role="alert">
            {error}
          </div>
        )}

        {weather && (
          <div className="wa-current">
            <div className="wa-current-left">
              <img
                className="wa-icon-large"
                src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}@4x.png`}
                alt={weather.weather[0].description}
              />
            </div>
            <div className="wa-current-right">
              <div className="wa-city">{weather.name}, {weather.sys?.country || ""}</div>
              <div className="wa-temp">{Math.round(weather.main.temp)}°C</div>
              <div className="wa-desc">{weather.weather[0].description}</div>
              <div className="wa-meta">
                <div>Feels: {Math.round(weather.main.feels_like)}°C</div>
                <div>Humidity: {weather.main.humidity}%</div>
                <div>Wind: {Math.round(weather.wind.speed)} m/s</div>
              </div>
            </div>
          </div>
        )}

        {forecast && forecast.length > 0 && (
          <div>
            <h3 className="wa-forecast-title">5-Day Forecast</h3>
            <div className="wa-forecast-scroll" role="list">
              {forecast.map((f, idx) => (
                <div className="wa-forecast-card" key={idx} role="listitem">
                  <div className="f-date">{formatDate(f.dt_txt)}</div>
                  <img
                    src={`https://openweathermap.org/img/wn/${f.weather[0].icon}@2x.png`}
                    alt={f.weather[0].description}
                    className="f-icon"
                  />
                  <div className="f-temp">{Math.round(f.main.temp)}°C</div>
                  <div className="f-desc">{f.weather[0].description}</div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
