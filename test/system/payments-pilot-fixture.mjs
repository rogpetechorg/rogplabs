// Ruby fixture materialized only inside the disposable Rails copy.
export default String.raw`# Executed by the Rails runner inside a disposable copy of Payments.
require "net/http"

$stdout.sync = true
actor = "lab-operator"
account = ReceivingAccount.create!(slug: "lab", adapter: "simulator", environment: Rails.env,
                                   wallet_id: "lab-wallet", enabled: true, verified_at: Time.current,
                                   webhook_secret_refs: [ "PAYMENTS_SECRET_LAB_ASAAS" ])
alt = ReceivingAccount.create!(slug: "lab-alt", adapter: "simulator", environment: Rails.env,
                              wallet_id: "lab-alt-wallet", enabled: true, verified_at: Time.current,
                              webhook_secret_refs: [ "PAYMENTS_SECRET_LAB_ASAAS_ALT" ])
scopes = %w[customers:write charges:create charges:read]
products = %w[labs another].to_h do |name|
  product = Product.create!(slug: name, enabled: true, allowed_methods: %w[pix credit_card],
                            limit_cents: 500_000, requests_per_minute: 240, fulfillment_status: "confirmed",
                            destination_url: "https://#{name}.example.test/webhooks/payments",
                            signing_secret_ref: "PAYMENTS_SECRET_LAB_#{name.upcase}")
  IntegrationAdministration.authorize!(product: product, account: account, actor: actor, reason: "isolated pilot")
  [ name, product ]
end
tokens = products.transform_values { |p| IntegrationAdministration.issue!(product: p, scopes: scopes, expires_at: 1.hour.from_now, actor: actor).last }
revoked, revoked_token = IntegrationAdministration.issue!(product: products.fetch("labs"), scopes: scopes,
                                                          expires_at: 1.hour.from_now, actor: actor)
IntegrationAdministration.revoke!(product: products.fetch("labs"), id: revoked.id, actor: actor, reason: "fixture")

key = OpenSSL::PKey::RSA.generate(2048)
jwk = JWT::JWK.new(key)
File.write(ENV.fetch("PAYMENTS_OIDC_JWKS_FILE"), JSON.generate(keys: [ jwk.export ]))
AdminGrant.create!(subject: actor, role: "operations", product: products.fetch("labs"))
AdminGrant.create!(subject: actor, role: "support", product: products.fetch("labs"))
oidc = JWT.encode({ sub: actor, iss: ENV.fetch("PAYMENTS_OIDC_ISSUER"), aud: ENV.fetch("PAYMENTS_OIDC_AUDIENCE"),
                    amr: [ "mfa" ], iat: Time.now.to_i, exp: Time.now.to_i + 1800 }, key, "RS256", { kid: jwk.kid })
puts "LAB #{JSON.generate(tokens.merge("revoked" => revoked_token, "oidc" => oidc))}"

$stdin.each_line do |line|
  # Puma commits between fixture commands. Read current rows, including counts.
  ActiveRecord::Base.connection_pool.clear_query_cache
  input = JSON.parse(line)
  product = products.fetch(input.fetch("product", "labs"))
  charge = product.charges.find_by(order_id: input["id"])
  value = case input.fetch("op")
  when "inspect"
    if charge
      { charge: charge.public_id, provider_id: charge.external_id, reference: charge.external_reference,
        account: charge.receiving_account.slug, status: charge.status, sequence: charge.event_sequence,
        attempts: PaymentAttempt.where(charge: charge).count,
        provider_rows: SimulatorResource.where(kind: "payments", external_reference: charge.external_reference).count,
        ledger: charge.financial_entries.group(:kind).count,
        deliveries: charge.deliveries.order(:sequence).map { |d| { body: JSON.parse(d.body), state: d.state, attempts: d.attempts, issue: d.issue } } }
    else
      { charges: product.charges.count, provider_rows: SimulatorResource.where(kind: "payments").count, replays: AuditEvent.where(action: "deliveries.replay").count }
    end
  when "customers"
    { mappings: CustomerMapping.where(product: product).group(:receiving_account_id).count,
      simulator_customers: SimulatorResource.where(kind: "customers").group(:receiving_account_id).count }
  when "transition"
    Providers.for(charge.receiving_account).transition!(charge.external_id, input.fetch("status"), **input.fetch("attrs", {}))
    true
  when "incoming"
    event = IncomingEvent.find_by!(event_id: input.fetch("event"))
    IncomingProcessing.call(event)
    { state: event.reload.state, issue: event.issue }
  when "reconcile"
    ChargeReconciliation.call(charge)
    charge.reload.public_payload.except(:checkout_url, :pix)
  when "deliver"
    delivery = charge.deliveries.find_by!(sequence: input.fetch("sequence"))
    delivery.update!(next_attempt_at: Time.current)
    target = input["target"]
    transport = if target
      uri = URI.parse(target)
      raise "Loopback fixture only" unless uri.host == "127.0.0.1" && uri.scheme == "http" && uri.path == "/webhooks/payments"
      Object.new.tap do |relay|
        relay.define_singleton_method(:post) do |url, bytes, headers|
          raise "Unexpected destination" unless url == product.destination_url
          Net::HTTP.post(uri, bytes, headers).code.to_i
        end
      end
    else
      WebhookDestination
    end
    DeliveryProcessing.call(delivery, transport: transport)
    { state: delivery.reload.state, attempts: delivery.attempts, issue: delivery.issue }
  when "bind"
    target = input.fetch("alternate") ? alt : account
    IntegrationAdministration.authorize!(product: product, account: target, actor: actor, reason: "synthetic rotation")
    target.slug
  when "rotate_token"
    IntegrationAdministration.issue!(product: product, scopes: scopes, expires_at: 1.hour.from_now, actor: actor).last
  when "revoke_token"
    previous = product.credentials.find_by!(digest: Digest::SHA256.hexdigest(tokens.fetch("labs")))
    IntegrationAdministration.revoke!(product: product, id: previous.id, actor: actor, reason: "synthetic rotation")
    true
  when "rotate_inbound"
    refs = [ "PAYMENTS_SECRET_LAB_ASAAS_NEXT" ]
    refs.unshift("PAYMENTS_SECRET_LAB_ASAAS") if input.fetch("overlap")
    account.update!(webhook_secret_refs: refs)
    true
  when "rotate_signing"
    product.update!(signing_secret_ref: "PAYMENTS_SECRET_LAB_LABS_NEXT")
    true
  when "private_destination"
    product.update!(destination_url: "https://127.0.0.1/webhooks/payments")
    true
  else
    raise "Unknown lab operation"
  end
  puts "LAB #{JSON.generate(value)}"
rescue StandardError => e
  warn "#{e.class}: #{e.message}"
  puts 'LAB {"fixture_error":true}'
end
`;
