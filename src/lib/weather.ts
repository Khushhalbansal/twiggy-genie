export interface ContextSuggestion {
  city: string;
  timeSlot: 'breakfast' | 'lunch' | 'evening_snack' | 'dinner' | 'late_night';
  weatherLabel: string;
  tempC: number | null;
  chips: string[];
}

function getIstSlot(now = new Date()): ContextSuggestion['timeSlot'] {
  const istHour = (now.getUTCHours() + 5 + (now.getUTCMinutes() + 30 >= 60 ? 1 : 0)) % 24;
  if (istHour >= 6 && istHour < 11) return 'breakfast';
  if (istHour >= 11 && istHour < 16) return 'lunch';
  if (istHour >= 16 && istHour < 19) return 'evening_snack';
  if (istHour >= 19 && istHour < 23) return 'dinner';
  return 'late_night';
}

export async function getTimeAndWeatherSuggestion(params: {
  city: string;
  lat: number;
  lng: number;
}): Promise<ContextSuggestion> {
  const timeSlot = getIstSlot();
  let weatherLabel = 'Pleasant';
  let tempC: number | null = null;

  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lng}&current=temperature_2m,precipitation,weather_code`,
      { next: { revalidate: 900 }, signal: AbortSignal.timeout(2500) },
    );
    if (res.ok) {
      const json = await res.json();
      const cur = json.current ?? {};
      tempC = typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m) : null;
      const precip = Number(cur.precipitation ?? 0);
      const code = Number(cur.weather_code ?? 0);
      if (precip > 0 || (code >= 51 && code <= 99)) weatherLabel = 'Rainy';
      else if ((tempC ?? 25) >= 32) weatherLabel = 'Hot';
      else if ((tempC ?? 25) <= 18) weatherLabel = 'Cool';
    }
  } catch {
    // Graceful fallback to time-of-day only
  }

  const chips: string[] = [];
  if (weatherLabel === 'Rainy') {
    chips.push('Barish ho rahi hai, garma-garam street food or biryani?');
  } else {
    chips.push('Bhai kuch teekha veg 300 ke andar, peanut mat daalna');
  }

  if (weatherLabel === 'Hot') chips.push('Something light, cool dessert or healthy bowl under ₹300');
  else if (timeSlot === 'breakfast') chips.push('Quick South Indian tiffin under ₹250');
  else if (timeSlot === 'lunch') chips.push('Fast lunch thali or biryani under 30 mins');
  else if (timeSlot === 'evening_snack') chips.push('Something spicy street food under ₹250');
  else if (timeSlot === 'dinner') chips.push('Spicy dinner under ₹350, arriving within 30 mins');
  else chips.push('Late-night comfort meal open right now');

  chips.push('Order from Spice House 7, whatever they recommend');

  return {
    city: params.city,
    timeSlot,
    weatherLabel,
    tempC,
    chips: chips.slice(0, 3),
  };
}
