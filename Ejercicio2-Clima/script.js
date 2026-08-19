const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
// Clave incluida únicamente para el ejercicio académico. En producción debe protegerse en un servidor.
const API_KEY = 'db3cfe370ae4ac5771319392c7e29d87';

const $ = id => document.getElementById(id);
const ui = {
  form:$('search-form'), input:$('search-input'), placeholder:$('placeholder'), loader:$('loader'),
  error:$('error'), card:$('weather-card'), city:$('city-name'), date:$('date-time'),
  icon:$('weather-icon'), temp:$('temperature'), description:$('description'), range:$('temp-range'),
  feels:$('feels-like'), humidity:$('humidity'), wind:$('wind'), pressure:$('pressure'),
  sunrise:$('sunrise'), sunset:$('sunset'), visibility:$('visibility'), location:$('location-btn'),
  celsius:$('celsius-btn'), fahrenheit:$('fahrenheit-btn'), update:$('last-update')
};

let climaActual = null;
let unidad = 'C';
let controlador = null;

function capitalizar(texto='') {
  return texto.charAt(0).toUpperCase()+texto.slice(1);
}

function construirURL({ciudad,latitud,longitud}) {
  const parametros = new URLSearchParams({
    appid:API_KEY,
    units:'metric',
    lang:'es'
  });
  if (ciudad) parametros.set('q',ciudad);
  else {
    parametros.set('lat',latitud);
    parametros.set('lon',longitud);
  }
  return `${WEATHER_URL}?${parametros}`;
}

async function buscarClima(consulta,signal) {
  const respuesta = await fetch(construirURL(consulta),{signal});
  if (!respuesta.ok) {
    const mensajes = {
      400:'Escribe una ciudad válida.',
      401:'La clave de OpenWeatherMap no es válida o todavía no está activa.',
      404:'No encontramos esa ciudad. Revisa el nombre e intenta de nuevo.',
      429:'Se alcanzó el límite de consultas. Intenta nuevamente más tarde.'
    };
    throw new Error(mensajes[respuesta.status] || `OpenWeatherMap respondió con el estado ${respuesta.status}.`);
  }
  return respuesta.json();
}

function fechaLocal(data) {
  const fecha = new Date((data.dt+data.timezone)*1000);
  return fecha.toLocaleString('es-CO',{
    weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'UTC'
  });
}

function horaLocal(timestamp,timezone) {
  return new Date((timestamp+timezone)*1000).toLocaleTimeString('es-CO',{
    hour:'2-digit',minute:'2-digit',timeZone:'UTC'
  });
}

function convertir(celsius) {
  return unidad==='C' ? celsius : (celsius*9/5)+32;
}

function grados(valor) {
  return `${Math.round(convertir(valor))}°`;
}

function actualizarTemperaturas() {
  if (!climaActual) return;
  ui.temp.textContent=grados(climaActual.main.temp);
  ui.feels.textContent=`${grados(climaActual.main.feels_like)}${unidad}`;
  ui.range.textContent=`Mín. ${grados(climaActual.main.temp_min)} · Máx. ${grados(climaActual.main.temp_max)}`;
}

function cambiarUnidad(nuevaUnidad) {
  unidad=nuevaUnidad;
  const esCelsius=unidad==='C';
  ui.celsius.classList.toggle('active',esCelsius);
  ui.fahrenheit.classList.toggle('active',!esCelsius);
  ui.celsius.setAttribute('aria-pressed',String(esCelsius));
  ui.fahrenheit.setAttribute('aria-pressed',String(!esCelsius));
  actualizarTemperaturas();
}

function actualizarFondo(data) {
  const condicion=data.weather[0].main.toLowerCase();
  const momento=data.weather[0].icon.endsWith('n')?'noche':'dia';
  document.body.className=`clima-${condicion} ${momento}`;
}

function mostrarClima(data) {
  climaActual=data;
  actualizarFondo(data);
  ui.city.textContent=`${data.name}, ${data.sys.country}`;
  ui.date.textContent=capitalizar(fechaLocal(data));
  ui.icon.src=`https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
  ui.icon.alt=`Condición actual: ${data.weather[0].description}`;
  ui.description.textContent=capitalizar(data.weather[0].description);
  ui.humidity.textContent=`${data.main.humidity}%`;
  ui.wind.textContent=`${(data.wind.speed*3.6).toFixed(1)} km/h`;
  ui.pressure.textContent=`${data.main.pressure} hPa`;
  ui.sunrise.textContent=horaLocal(data.sys.sunrise,data.timezone);
  ui.sunset.textContent=horaLocal(data.sys.sunset,data.timezone);
  ui.visibility.textContent=`${((data.visibility??0)/1000).toFixed(1)} km`;
  ui.update.textContent=`Actualizado: ${new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}`;
  actualizarTemperaturas();
}

async function cargar(consulta) {
  controlador?.abort();
  const solicitud=new AbortController();
  controlador=solicitud;
  ui.placeholder.classList.add('hidden');
  ui.loader.classList.remove('hidden');
  ui.error.classList.add('hidden');
  ui.card.classList.add('hidden');
  try {
    const datos=await buscarClima(consulta,solicitud.signal);
    mostrarClima(datos);
    ui.card.classList.remove('hidden');
  } catch (error) {
    if (error.name==='AbortError') return;
    ui.error.textContent=error.message;
    ui.error.classList.remove('hidden');
  } finally {
    if (controlador===solicitud) ui.loader.classList.add('hidden');
  }
}

ui.form.addEventListener('submit',evento=>{
  evento.preventDefault();
  const ciudad=ui.input.value.trim();
  if (ciudad) cargar({ciudad});
});

document.querySelectorAll('[data-city]').forEach(boton=>boton.addEventListener('click',()=>{
  const ciudad=boton.dataset.city;
  ui.input.value=boton.textContent;
  cargar({ciudad});
}));

ui.location.addEventListener('click',()=>{
  if (!navigator.geolocation) {
    ui.error.textContent='Tu navegador no permite obtener la ubicación.';
    ui.error.classList.remove('hidden');
    return;
  }
  ui.location.disabled=true;
  ui.location.textContent='Obteniendo ubicación…';
  navigator.geolocation.getCurrentPosition(
    posicion=>{
      ui.location.disabled=false;
      ui.location.textContent='◎ Usar mi ubicación';
      cargar({latitud:posicion.coords.latitude,longitud:posicion.coords.longitude});
    },
    ()=>{
      ui.location.disabled=false;
      ui.location.textContent='◎ Usar mi ubicación';
      ui.error.textContent='No se pudo acceder a tu ubicación. Revisa los permisos del navegador.';
      ui.error.classList.remove('hidden');
    },
    {enableHighAccuracy:false,timeout:10000,maximumAge:300000}
  );
});

ui.celsius.addEventListener('click',()=>cambiarUnidad('C'));
ui.fahrenheit.addEventListener('click',()=>cambiarUnidad('F'));
