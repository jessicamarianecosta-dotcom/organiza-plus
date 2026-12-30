-- Interruptor "Página infantil" em Meu perfil: troca a página pública para a
-- versão infantil (fonte arredondada e desenhos), mantendo a cor do tema.
-- Aditivo: uma coluna nova em profiles e a mesma view public_profiles com essa
-- coluna no fim (create or replace view só acrescenta; as colunas e as
-- permissões que já existem continuam iguais). Pode ser rodado de novo.
alter table profiles add column if not exists page_kids boolean not null default false;

create or replace view public_profiles as
 select id, name, slug, profession, bio, photo_url, whatsapp, city, state,
    specialties, online, in_person, crm_cro_crp, instagram, online_platform,
    online_price, presential_price, clinic_name, clinic_address, clinic_maps_link,
    theme_color, gallery_urls, intro_video_url, testimonials, font_style,
    hidden_sections, page_kids
   from profiles;
