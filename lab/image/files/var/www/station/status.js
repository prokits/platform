// Ask for the newest reading every ten seconds.
async function update() {
  const box = document.getElementById("latest");
  try {
    const reading = await (await fetch("/api/latest")).json();
    box.textContent = `Wind ${reading.wind_kn} knots, gusts ${reading.gust_kn}, at ${reading.time}`;
  } catch {
    box.textContent = "no data";
  }
}
update();
setInterval(update, 10000);
