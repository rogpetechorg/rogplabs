# Preparar uma landing page

Abra um worktree do repositório que já possui a marca ou a aplicação. Para uma campanha sem repositório próprio, use o workspace Projetos-ROGP. Consulte apenas o perfil da marca e as evidências da oferta. Use a skill de landing page para layout, qualidade e publicação.

```bash
python3 .rogp-orca/tools/landing_page.py iniciar minha-campanha
python3 .rogp-orca/tools/landing_page.py gerar minha-campanha
python3 -m http.server 4173 --bind 127.0.0.1 --directory landings/minha-campanha
```

Entre os dois primeiros comandos, preencha o brief com público, promessa, destino do CTA e fonte da oferta. Confirme preço, termos, depoimentos e direitos de cada imagem quando a página precisar deles. A imagem opcional tem os campos `arquivo`, `largura`, `altura` e `alt`. O preview sai na pasta da campanha com `noindex`.

Abra o preview no navegador do worktree. Verifique hierarquia, celular, teclado e o destino do CTA. Aprimore o visual com o design da marca. Para publicar, use a rota e a pipeline do projeto dono, com staging, revisão e prova do candidato. Registre o domínio aprovado, as origens dos assets, o consentimento de analytics quando aplicável e a revisão publicada no estado da campanha.
