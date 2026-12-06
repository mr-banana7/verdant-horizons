// Cambi: manual currency conversion with a user-supplied rate.
import { $, money } from "./util.js";

function calculate() {
  const amount = Number($("fxAmount").value);
  const rate = Number($("fxRate").value);
  const from = $("fxFrom").value;
  const to = $("fxTo").value;
  if (!$("fxRate").value || !Number.isFinite(rate) || rate <= 0 || !Number.isFinite(amount) || amount < 0 || from === to) {
    $("fxResult").textContent = "Inserisci due valute diverse e un tasso positivo verificato.";
    return;
  }
  $("fxResult").textContent = `${money(amount)} ${from} × ${rate} = ${money(amount * rate)} ${to} (stima, senza costi).`;
}

export function initFx() {
  $("fxCalculate").addEventListener("click", calculate);
}
