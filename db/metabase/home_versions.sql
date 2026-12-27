-- Caminho por versão da página inicial, só de quem aceitou a medição. Conta sessões; o quadro de /admin/ conta navegadores.
SELECT payload->'properties'->>'version' AS versao,
 count(DISTINCT nullif(payload->>'sessionId','')) FILTER (WHERE payload->>'name'='landing_view') AS sessoes,
 count(DISTINCT nullif(payload->>'sessionId','')) FILTER (WHERE payload->>'name'='cta_click') AS sessoes_com_clique,
 count(DISTINCT nullif(payload->>'sessionId','')) FILTER (WHERE payload->>'name'='form_start' AND payload->'properties'->>'form'='waitlist') AS sessoes_que_iniciaram,
 count(*) FILTER (WHERE payload->>'name'='form_submit_success') AS inscricoes,
 count(*) FILTER (WHERE payload->>'name'='doi_confirmed') AS confirmadas,
 count(*) FILTER (WHERE payload->>'name'='payment_confirmed') AS pagamentos
FROM gateway_events WHERE source='urn:rogpe:rogplabs:production' AND payload->>'brand'='rogpLabs' AND event_time>=now()-interval '30 days'
 AND payload->'properties'->>'version' IN ('1','2')
GROUP BY 1 ORDER BY 1;
