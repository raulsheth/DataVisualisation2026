export const loadAndProcessData = () =>


    // Component adapted from Problem Sheet 4's provided materials

    Promise.all([
        d3.json('./data/50m.json'),
        d3.tsv('./data/50m.tsv'),
        d3.csv('./data/total_breakdown_ghg.csv'),
        d3.csv('./data/sector_breakdown_ghg.csv')
    ])
    .then(([topoData, tsvData, totalData, sectorData]) => {
        const rowById = {};
        tsvData.forEach(d => {
        rowById[d.iso_n3] = d;
      });

      const countries = topojson.feature(topoData, topoData.objects.countries);      
      countries.features.forEach(d => {
        Object.assign(d.properties, rowById[d.id]);
      });

      totalData.forEach(d => {
        d.year = +d.year;
        d.total_mt = +d.total_mt;
        d.per_capita_t_per_cap = +d.per_capita_t_per_cap;
        d.per_gdp_t_per_kusd = +d.per_gdp_t_per_kusd;
        d.country_share_world_total_pct = +d.country_share_world_total_pct;
      });


       sectorData.forEach(d => {
        d.year = +d.year;
        d.sector_total = +d.sector_total;
        d.sector_per_capita = +d.sector_per_capita;
        d.sector_per_gdp = +d.sector_per_gdp;
        d.sector_share_country_total_emissions_pct = +d.sector_share_country_total_emissions_pct;
        d.sector_share_world_emissions_in_sector_pct = +d.sector_share_world_emissions_in_sector_pct;
      });


      const years = Array.from(new Set(totalData.map (d => d.year))).sort((a,b) => a-b); // Sorts and removes duplicates
      const countryCode = new Map(totalData.map(d => [d.country_code, d.country])); 
      const sectors = Array.from(new Set(sectorData
        .map(d => d.sector)
        .filter(d => d !== ''))) 
        .sort();

      return {
        countries,
        countryCode,
        totalData,
        sectorData,
        years,
        sectors
      };
    });