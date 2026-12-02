import {showTooltip, moveTooltip, hideTooltip} from './tooltip.js';

export const buttonGroup = (parent, props) => {
    const {
        options,
        selectedOption,
        onOptionSelected,
        labelFunction,
        industryFunction
    } = props

    const buttons = parent.selectAll('button').data(options, d => d);
    const buttonsEnter = buttons.enter().append('button');

    buttonsEnter.merge(buttons)
        .attr('class', d => d === selectedOption ? 'active' : null)
        .text(d => labelFunction ? labelFunction(d) : d)
        .on('click', (event, d) => onOptionSelected(d))
        .on('mouseover', (event, d) => {
            if(!industryFunction) return;
            const body = industryFunction(d);
            showTooltip(event, d, body); // Shows explanation for each industry
        })
        .on('mousemove', moveTooltip)
        .on('mouseout', hideTooltip);

    buttons.exit().remove();
}